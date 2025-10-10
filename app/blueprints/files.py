import os
from flask import Blueprint, render_template
from flask_login import login_required, current_user
from ..config import Config

files_bp = Blueprint("files", __name__)


@files_bp.route("/")
@login_required
def dashboard():
    # Placeholder: counts
    upload_count = sum(len(files) for _, _, files in os.walk(Config.UPLOAD_FOLDER)) if os.path.exists(Config.UPLOAD_FOLDER) else 0
    return render_template("dashboard.html", upload_count=upload_count, user=current_user)
