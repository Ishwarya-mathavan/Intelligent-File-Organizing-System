import os
from pathlib import Path


class Config:
    BASE_DIR = Path(__file__).resolve().parent.parent
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key-change")
    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL", f"sqlite:///{BASE_DIR / 'intellifile.db'}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    UPLOAD_FOLDER = str(BASE_DIR / "uploads")
    PROCESSED_FOLDER = str(BASE_DIR / "processed")
    MAX_CONTENT_LENGTH = 1024 * 1024 * 200  # 200MB

    # Rate limiting
    RATELIMIT_DEFAULT = "60 per minute"

    # API Keys (optional)
    OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

    # Tesseract
    TESSERACT_CMD = os.getenv("TESSERACT_CMD")  # optional override path
