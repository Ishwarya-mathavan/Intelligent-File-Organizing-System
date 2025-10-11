import os
import hashlib
from pathlib import Path
from flask import Blueprint, request, jsonify, current_app, send_file
from flask_login import login_required, current_user
from werkzeug.utils import secure_filename
from ..services.extract import extract_text_from_file, get_exif_metadata
from ..services.ai import suggest_categories
from ..services.search_index import SearchIndex
from ..models import FileMetadata
from ..extensions import db
from ..data_structures.tree import NaryTree, TreeNode
from ..services.cv import analyze_image
from ..services.convert import convert_file

api_bp = Blueprint("api", __name__)
search_index = SearchIndex()


def _file_md5(path: Path) -> str:
    h = hashlib.md5()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            h.update(chunk)
    return h.hexdigest()


@api_bp.post("/upload")
@login_required
def upload():
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400
    file = request.files["file"]
    if file.filename == "":
        return jsonify({"error": "Empty filename"}), 400
    filename = secure_filename(file.filename)
    target_dir = Path(current_app.config["UPLOAD_FOLDER"]) / str(current_user.id)
    target_dir.mkdir(parents=True, exist_ok=True)
    path = target_dir / filename
    file.save(str(path))

    # Fast MD5 calculation
    md5 = _file_md5(path)
    
    # Create metadata record immediately
    meta = FileMetadata(
        user_id=current_user.id,
        filename=filename,
        rel_path=str(path.relative_to(current_app.config["UPLOAD_FOLDER"])),
        md5_hash=md5,
        size_bytes=path.stat().st_size,
        mime_type=file.content_type,
        exif_json=None,  # Will be processed later
        tags_json=None,
    )
    db.session.add(meta)
    db.session.commit()

    # Process text extraction and indexing in background (non-blocking)
    try:
        # Quick text extraction for small files only
        if path.stat().st_size < 1024 * 1024:  # Only for files < 1MB
            text = extract_text_from_file(path)
            search_index.index_document(doc_id=str(meta.id), filename=filename, content=text)
        else:
            # For larger files, just index filename
            search_index.index_document(doc_id=str(meta.id), filename=filename, content="")
    except Exception:
        # If processing fails, still index filename
        search_index.index_document(doc_id=str(meta.id), filename=filename, content="")

    return jsonify({"id": meta.id, "md5": md5, "status": "uploaded"})


@api_bp.get("/search")
@login_required
def search():
    q = request.args.get("q", "").strip()
    fuzzy = request.args.get("fuzzy", "true").lower() == "true"
    
    if not q:
        # Return all files for the user when no query
        files = FileMetadata.query.filter_by(user_id=current_user.id).all()
        results = [{"id": str(f.id), "filename": f.filename, "content": ""} for f in files]
    else:
        results = search_index.search(q, fuzzy=fuzzy)
    return jsonify(results)


@api_bp.get("/duplicates")
@login_required
def duplicates():
    by_hash = {}
    files = FileMetadata.query.filter_by(user_id=current_user.id).all()
    for f in files:
        by_hash.setdefault(f.md5_hash, []).append(
            {"id": f.id, "filename": f.filename, "rel_path": f.rel_path}
        )
    dups = [v for v in by_hash.values() if len(v) > 1]
    return jsonify(dups)


@api_bp.post("/categorize")
@login_required
def categorize():
    data = request.get_json() or {}
    text = data.get("text", "")
    categories = suggest_categories(text)
    return jsonify({"categories": categories})


@api_bp.get("/download/<int:file_id>")
@login_required
def download(file_id: int):
    meta = db.session.get(FileMetadata, file_id)
    if not meta or meta.user_id != current_user.id:
        return jsonify({"error": "Not found"}), 404
    path = Path(current_app.config["UPLOAD_FOLDER"]) / meta.rel_path
    if not path.exists():
        return jsonify({"error": "Missing file"}), 404
    return send_file(str(path), as_attachment=True, download_name=meta.filename)


@api_bp.get("/tree")
@login_required
def tree():
    root_dir = Path(current_app.config["UPLOAD_FOLDER"]) / str(current_user.id)
    tree = NaryTree(root_name=str(current_user.username), root_path=str(root_dir))
    if root_dir.exists():
        def build(node: TreeNode, path: Path):
            for entry in sorted(path.iterdir(), key=lambda p: (not p.is_dir(), p.name.lower())):
                if entry.is_dir():
                    child = TreeNode(name=entry.name, path=str(entry), is_dir=True)
                    node.add_child(child)
                    build(child, entry)
                else:
                    node.files.append({"name": entry.name, "path": str(entry)})
        build(tree.root, root_dir)
    return jsonify(tree.to_dict())


@api_bp.post("/smart_suggestions")
@login_required
def smart_suggestions():
    root_dir = Path(current_app.config["UPLOAD_FOLDER"]) / str(current_user.id)
    suggestions = []
    if root_dir.exists():
        for entry in root_dir.glob("**/*"):
            if entry.is_file() and entry.suffix.lower() in {".png", ".jpg", ".jpeg"}:
                label = analyze_image(entry)
                suggestions.append({"file": str(entry.name), "label": label.get("label"), "hint": label.get("hint")})
    return jsonify(suggestions)


@api_bp.post("/batch")
@login_required
def batch():
    data = request.get_json() or {}
    action = data.get("action")
    file_ids = data.get("file_ids", [])
    results = []
    for fid in file_ids:
        meta = db.session.get(FileMetadata, int(fid))
        if not meta or meta.user_id != current_user.id:
            results.append({"id": fid, "status": "not_found"})
            continue
        src = Path(current_app.config["UPLOAD_FOLDER"]) / meta.rel_path
        if action == "delete":
            try:
                if src.exists():
                    src.unlink()
                db.session.delete(meta)
                db.session.commit()
                results.append({"id": fid, "status": "deleted"})
            except Exception as e:
                results.append({"id": fid, "status": f"error: {e}"})
        else:
            results.append({"id": fid, "status": "unsupported_action"})
    return jsonify(results)


@api_bp.post("/convert")
@login_required
def convert_endpoint():
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400
    fmt = request.form.get("format", "pdf")
    f = request.files["file"]
    if f.filename == "":
        return jsonify({"error": "Empty filename"}), 400
    temp_dir = Path(current_app.config["PROCESSED_FOLDER"]) / str(current_user.id)
    temp_dir.mkdir(parents=True, exist_ok=True)
    src_path = temp_dir / f.filename
    f.save(str(src_path))
    out_path = convert_file(src_path, fmt, temp_dir)
    return send_file(str(out_path), as_attachment=True, download_name=out_path.name)
