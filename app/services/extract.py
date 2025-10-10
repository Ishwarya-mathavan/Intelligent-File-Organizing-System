from __future__ import annotations
from pathlib import Path
from typing import Optional
import os
import io
import fitz  # PyMuPDF
from PIL import Image, ExifTags
import pytesseract
import exifread

from ..config import Config


if Config.TESSERACT_CMD:
    pytesseract.pytesseract.tesseract_cmd = Config.TESSERACT_CMD


def extract_text_from_image(path: Path) -> str:
    image = Image.open(path)
    text = pytesseract.image_to_string(image)
    return text or ""


def extract_text_from_pdf(path: Path) -> str:
    text_parts = []
    with fitz.open(str(path)) as doc:
        for page in doc:
            text = page.get_text() or ""
            if text.strip():
                text_parts.append(text)
            else:
                # OCR fallback by rendering page as image
                pix = page.get_pixmap()
                img = Image.open(io.BytesIO(pix.tobytes("png")))
                text_parts.append(pytesseract.image_to_string(img) or "")
    return "\n".join(text_parts)


def extract_text_from_file(path: Path) -> str:
    suffix = path.suffix.lower()
    if suffix in {".png", ".jpg", ".jpeg", ".tiff", ".bmp", ".gif"}:
        return extract_text_from_image(path)
    if suffix == ".pdf":
        return extract_text_from_pdf(path)
    try:
        with open(path, "r", errors="ignore") as f:
            return f.read()
    except Exception:
        return ""


def get_exif_metadata(path: Path) -> str:
    try:
        with open(path, "rb") as f:
            tags = exifread.process_file(f, details=False)
        cleaned = {str(k): str(v) for k, v in tags.items()}
        return str(cleaned)
    except Exception:
        try:
            img = Image.open(path)
            exif = img.getexif()
            if not exif:
                return "{}"
            readable = {}
            for key, val in exif.items():
                label = ExifTags.TAGS.get(key, str(key))
                readable[label] = str(val)
            return str(readable)
        except Exception:
            return "{}"
