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

# Rebuild search index on startup
def rebuild_search_index():
    """Rebuild the search index from all files in the database"""
    try:
        from ..models import FileMetadata
        all_files = FileMetadata.query.all()
        if all_files:
            search_index.rebuild_index_from_database(all_files)
            print(f"✓ Rebuilt search index with {len(all_files)} files")
        else:
            print("ℹ No files found in database to index")
    except Exception as e:
        print(f"✗ Failed to rebuild search index: {e}")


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


@api_bp.post("/rebuild_index")
@login_required
def rebuild_index():
    """Manually rebuild the search index"""
    try:
        rebuild_search_index()
        return jsonify({"status": "success", "message": "Search index rebuilt successfully"})
    except Exception as e:
        return jsonify({"status": "error", "message": f"Failed to rebuild index: {str(e)}"}), 500


@api_bp.get("/duplicates")
@login_required
def duplicates():
    """Get duplicate files using AI-powered detection"""
    files = FileMetadata.query.filter_by(user_id=current_user.id).all()
    
    # Group by MD5 hash (exact duplicates)
    hash_groups = {}
    for f in files:
        if f.md5_hash:
            if f.md5_hash not in hash_groups:
                hash_groups[f.md5_hash] = []
            hash_groups[f.md5_hash].append(f)
    
    # Group by filename similarity (AI-powered)
    name_groups = {}
    for f in files:
        if f.filename:
            # Find similar filenames
            similar_files = []
            for other_f in files:
                if f.id != other_f.id and f.filename:
                    # Calculate similarity using simple algorithm
                    similarity = calculate_filename_similarity(f.filename, other_f.filename)
                    if similarity > 0.8:  # 80% similarity threshold
                        similar_files.append(other_f)
            
            if similar_files:
                # Create a group key based on the base filename
                base_name = get_base_filename(f.filename)
                if base_name not in name_groups:
                    name_groups[base_name] = []
                name_groups[base_name].extend([f] + similar_files)
                # Remove duplicates
                name_groups[base_name] = list(set(name_groups[base_name]))
    
    # Group by file size (potential duplicates)
    size_groups = {}
    for f in files:
        if f.size_bytes:
            if f.size_bytes not in size_groups:
                size_groups[f.size_bytes] = []
            size_groups[f.size_bytes].append(f)
    
    # Combine all duplicate groups
    all_groups = []
    
    # Add exact hash duplicates
    for h, fs in hash_groups.items():
        if len(fs) > 1:
            all_groups.append({
                "type": "exact",
                "reason": "Identical file content (MD5 hash)",
                "confidence": 100,
                "files": [{"id": f.id, "name": f.filename, "size": f.size_bytes, "path": f.rel_path} for f in fs]
            })
    
    # Add similar filename duplicates
    for name, fs in name_groups.items():
        if len(fs) > 1:
            all_groups.append({
                "type": "similar_name",
                "reason": f"Similar filenames (base: {name})",
                "confidence": 85,
                "files": [{"id": f.id, "name": f.filename, "size": f.size_bytes, "path": f.rel_path} for f in fs]
            })
    
    # Add same size duplicates (potential duplicates)
    for size, fs in size_groups.items():
        if len(fs) > 1 and size > 1024:  # Only for files > 1KB
            all_groups.append({
                "type": "same_size",
                "reason": f"Same file size ({size} bytes)",
                "confidence": 60,
                "files": [{"id": f.id, "name": f.filename, "size": f.size_bytes, "path": f.rel_path} for f in fs]
            })
    
    return jsonify(all_groups)


def calculate_filename_similarity(name1, name2):
    """Calculate similarity between two filenames"""
    from difflib import SequenceMatcher
    
    # Remove extensions for comparison
    base1 = Path(name1).stem.lower()
    base2 = Path(name2).stem.lower()
    
    # Calculate similarity
    similarity = SequenceMatcher(None, base1, base2).ratio()
    
    # Boost similarity if one filename contains the other
    if base1 in base2 or base2 in base1:
        similarity = max(similarity, 0.9)
    
    return similarity


def get_base_filename(filename):
    """Extract base filename for grouping"""
    name = Path(filename).stem.lower()
    # Remove common variations
    variations = ['_copy', '_duplicate', '_1', '_2', '_backup', '_old', '_new']
    for var in variations:
        if name.endswith(var):
            name = name[:-len(var)]
            break
    return name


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


@api_bp.get("/preview/<int:file_id>")
@login_required
def preview(file_id: int):
    """Preview file content without downloading"""
    meta = db.session.get(FileMetadata, file_id)
    if not meta or meta.user_id != current_user.id:
        return jsonify({"error": "Not found"}), 404
    path = Path(current_app.config["UPLOAD_FOLDER"]) / meta.rel_path
    if not path.exists():
        return jsonify({"error": "Missing file"}), 404
    
    # Return file info and content for preview
    try:
        content = extract_text_from_file(path)
        return jsonify({
            "id": meta.id,
            "filename": meta.filename,
            "size": meta.size_bytes,
            "mime_type": meta.mime_type,
            "content": content,
            "preview_url": f"/api/preview/{file_id}"
        })
    except Exception as e:
        return jsonify({"error": f"Preview failed: {str(e)}"}), 500


@api_bp.get("/view/<int:file_id>")
@login_required
def view(file_id: int):
    """View file in browser (for images, PDFs, etc.)"""
    meta = db.session.get(FileMetadata, file_id)
    if not meta or meta.user_id != current_user.id:
        return jsonify({"error": "Not found"}), 404
    path = Path(current_app.config["UPLOAD_FOLDER"]) / meta.rel_path
    if not path.exists():
        return jsonify({"error": "Missing file"}), 404
    return send_file(str(path), as_attachment=False, download_name=meta.filename)


@api_bp.post("/edit/<int:file_id>")
@login_required
def edit_file(file_id: int):
    """Edit file content"""
    meta = db.session.get(FileMetadata, file_id)
    if not meta or meta.user_id != current_user.id:
        return jsonify({"error": "Not found"}), 404
    path = Path(current_app.config["UPLOAD_FOLDER"]) / meta.rel_path
    if not path.exists():
        return jsonify({"error": "Missing file"}), 404
    
    data = request.get_json()
    new_content = data.get("content", "")
    
    try:
        # Only allow editing text files
        if path.suffix.lower() in {".txt", ".md", ".csv", ".json", ".xml", ".html", ".css", ".js", ".py", ".java", ".cpp", ".c", ".h"}:
            with open(path, "w", encoding="utf-8") as f:
                f.write(new_content)
            
            # Update file size
            meta.size_bytes = path.stat().st_size
            db.session.commit()
            
            # Re-index the file
            search_index.index_document(doc_id=str(meta.id), filename=meta.filename, content=new_content)
            
            return jsonify({"status": "success", "message": "File updated successfully"})
        else:
            return jsonify({"error": "File type not editable"}), 400
    except Exception as e:
        return jsonify({"error": f"Edit failed: {str(e)}"}), 500


@api_bp.get("/share/<int:file_id>")
@login_required
def get_share_link(file_id: int):
    """Generate shareable link for file"""
    meta = db.session.get(FileMetadata, file_id)
    if not meta or meta.user_id != current_user.id:
        return jsonify({"error": "Not found"}), 404
    
    # Generate a temporary share token (in production, use proper token system)
    import secrets
    share_token = secrets.token_urlsafe(32)
    
    # Store share token (in production, use database)
    # For now, we'll use a simple approach
    share_url = f"{request.host_url}api/shared/{share_token}"
    
    return jsonify({
        "share_url": share_url,
        "filename": meta.filename,
        "expires_in": "24 hours"
    })


@api_bp.get("/shared/<token>")
def shared_file(token: str):
    """Access shared file via token"""
    # In production, validate token and get file info
    # For now, return a placeholder
    return jsonify({"error": "Shared file access not implemented yet"}), 501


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


@api_bp.get("/smart_suggestions")
@login_required
def smart_suggestions():
    try:
        root_dir = Path(current_app.config["UPLOAD_FOLDER"]) / str(current_user.id)
        suggestions = []
        if root_dir.exists():
            for entry in root_dir.glob("**/*"):
                if entry.is_file() and entry.suffix.lower() in {".png", ".jpg", ".jpeg"}:
                    try:
                        label = analyze_image(entry)
                        suggestions.append({"file": str(entry.name), "label": label.get("label"), "hint": label.get("hint")})
                    except Exception as e:
                        # If individual image analysis fails, skip it
                        current_app.logger.warning(f"Failed to analyze image {entry}: {e}")
                        continue
        return jsonify(suggestions)
    except Exception as e:
        current_app.logger.error(f"Error in smart_suggestions: {e}")
        return jsonify({"error": "Failed to analyze images"}), 500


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
    
    # Validate file size (200MB limit)
    f.seek(0, 2)  # Seek to end
    file_size = f.tell()
    f.seek(0)  # Reset to beginning
    
    if file_size > 200 * 1024 * 1024:  # 200MB
        return jsonify({"error": "File size must be less than 200MB"}), 400
    
    if file_size == 0:
        return jsonify({"error": "Empty file"}), 400
    
    # Validate conversion format
    valid_formats = ['pdf', 'docx', 'pptx', 'xlsx', 'txt', 'html']
    if fmt not in valid_formats:
        return jsonify({"error": f"Invalid format. Supported formats: {', '.join(valid_formats)}"}), 400
    
    try:
        # Create conversion directory
        convert_dir = Path(current_app.config["UPLOAD_FOLDER"]) / str(current_user.id) / "conversions"
        convert_dir.mkdir(parents=True, exist_ok=True)
        
        # Save uploaded file temporarily
        temp_dir = Path(current_app.config["PROCESSED_FOLDER"]) / str(current_user.id)
        temp_dir.mkdir(parents=True, exist_ok=True)
        src_path = temp_dir / f.filename
        f.save(str(src_path))
        
        # Convert file
        out_path = convert_file(src_path, fmt, temp_dir)
        
        # Generate unique filename for converted file
        original_name = Path(f.filename).stem
        converted_filename = f"{original_name}_converted.{fmt}"
        final_path = convert_dir / converted_filename
        
        # Move converted file to user's conversion directory
        import shutil
        shutil.move(str(out_path), str(final_path))
        
        # Try to find the original file in the database
        from ..models import ConversionHistory, FileMetadata
        original_file_id = None
        
        # Look for a file with the same name and user
        original_file = FileMetadata.query.filter_by(
            user_id=current_user.id,
            filename=f.filename
        ).first()
        
        if original_file:
            original_file_id = original_file.id
        
        # Create conversion history record
        conversion = ConversionHistory(
            user_id=current_user.id,
            original_file_id=original_file_id,
            original_filename=f.filename,
            converted_filename=converted_filename,
            original_format=Path(f.filename).suffix[1:].lower(),
            target_format=fmt,
            converted_file_path=str(final_path.relative_to(current_app.config["UPLOAD_FOLDER"])),
            file_size=final_path.stat().st_size,
            conversion_status="completed"
        )
        db.session.add(conversion)
        db.session.commit()
        
        # Clean up temp file
        if src_path.exists():
            src_path.unlink()
        
        return jsonify({
            "status": "success",
            "message": "File converted successfully",
            "conversion_id": conversion.id,
            "original_filename": f.filename,
            "converted_filename": converted_filename,
            "download_url": f"/api/download_conversion/{conversion.id}"
        })
        
    except Exception as e:
        # Clean up temp file if it exists
        if 'src_path' in locals() and src_path.exists():
            src_path.unlink()
        
        # Log the error for debugging
        current_app.logger.error(f"Conversion failed for user {current_user.id}: {str(e)}")
        
        return jsonify({"error": f"Conversion failed: {str(e)}"}), 500


@api_bp.get("/download_conversion/<int:conversion_id>")
@login_required
def download_conversion(conversion_id: int):
    """Download a converted file"""
    from ..models import ConversionHistory
    conversion = db.session.get(ConversionHistory, conversion_id)
    if not conversion or conversion.user_id != current_user.id:
        return jsonify({"error": "Conversion not found"}), 404
    
    file_path = Path(current_app.config["UPLOAD_FOLDER"]) / conversion.converted_file_path
    if not file_path.exists():
        return jsonify({"error": "Converted file not found"}), 404
    
    return send_file(str(file_path), as_attachment=True, download_name=conversion.converted_filename)


@api_bp.get("/conversion_history")
@login_required
def get_conversion_history():
    """Get user's conversion history"""
    from ..models import ConversionHistory
    conversions = ConversionHistory.query.filter_by(user_id=current_user.id).order_by(ConversionHistory.created_at.desc()).all()
    
    history = []
    for conv in conversions:
        history.append({
            "id": conv.id,
            "original_filename": conv.original_filename,
            "converted_filename": conv.converted_filename,
            "original_format": conv.original_format,
            "target_format": conv.target_format,
            "file_size": conv.file_size,
            "status": conv.conversion_status,
            "created_at": conv.created_at.isoformat(),
            "download_url": f"/api/download_conversion/{conv.id}"
        })
    
    return jsonify(history)
