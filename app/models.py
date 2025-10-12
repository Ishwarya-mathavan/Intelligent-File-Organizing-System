from __future__ import annotations
from typing import Optional
from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash
from flask_login import UserMixin
from .extensions import db, login_manager


class User(UserMixin, db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)

    def set_password(self, password: str) -> None:
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        return check_password_hash(self.password_hash, password)

    @staticmethod
    def create_default_users() -> None:
        admin = User(username="admin")
        admin.set_password("admin123")
        demo = User(username="demo")
        demo.set_password("demo123")
        db.session.add_all([admin, demo])
        db.session.commit()


@login_manager.user_loader
def load_user(user_id: str) -> Optional[User]:
    return db.session.get(User, int(user_id))


class FileMetadata(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    filename = db.Column(db.String(255), nullable=False)
    rel_path = db.Column(db.String(1024), nullable=False)
    md5_hash = db.Column(db.String(64), index=True)
    size_bytes = db.Column(db.Integer)
    mime_type = db.Column(db.String(128))
    exif_json = db.Column(db.Text)
    tags_json = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship("User", backref=db.backref("files", lazy=True))


class ConversionHistory(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    original_file_id = db.Column(db.Integer, db.ForeignKey("file_metadata.id"), nullable=True)  # Made nullable
    original_filename = db.Column(db.String(255), nullable=False)
    converted_filename = db.Column(db.String(255), nullable=False)
    original_format = db.Column(db.String(20), nullable=False)
    target_format = db.Column(db.String(20), nullable=False)
    converted_file_path = db.Column(db.String(1024), nullable=False)
    file_size = db.Column(db.Integer, nullable=False)
    conversion_status = db.Column(db.String(20), default="completed")  # completed, failed, processing
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    user = db.relationship("User", backref=db.backref("conversions", lazy=True))
    original_file = db.relationship("FileMetadata", backref=db.backref("conversions", lazy=True))
