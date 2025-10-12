import os
from flask import Flask
from .config import Config
from .extensions import db, login_manager, limiter
from .models import User


def create_app() -> Flask:
    app = Flask(__name__, static_folder="../static", template_folder="../templates")
    app.config.from_object(Config())

    # Ensure necessary dirs
    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
    os.makedirs(app.config["PROCESSED_FOLDER"], exist_ok=True)

    # Init extensions
    db.init_app(app)
    login_manager.init_app(app)
    limiter.init_app(app)

    with app.app_context():
        db.create_all()
        # Seed users if not present
        if not User.query.filter_by(username="admin").first():
            User.create_default_users()
        
        # Initialize search index after database is ready
        from .blueprints.api import rebuild_search_index
        rebuild_search_index()

    # Register blueprints
    from .blueprints.auth import auth_bp
    from .blueprints.files import files_bp
    from .blueprints.api import api_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(files_bp)
    app.register_blueprint(api_bp, url_prefix="/api")

    return app
