#!/usr/bin/env python3
"""
IntelliFile Organizer - Startup Script
Run this script to start the application
"""

import os
import sys
from pathlib import Path

def check_requirements():
    """Check if all required packages are installed"""
    try:
        import flask
        import flask_login
        import flask_sqlalchemy
        import flask_limiter
        print("✓ All required packages are installed")
        return True
    except ImportError as e:
        print(f"✗ Missing required package: {e}")
        print("Please install requirements: pip install -r requirements.txt")
        return False

def setup_directories():
    """Create necessary directories"""
    dirs = ['uploads', 'processed', 'static', 'templates']
    for dir_name in dirs:
        Path(dir_name).mkdir(exist_ok=True)
    print("✓ Directory structure verified")

def main():
    """Main startup function"""
    print("Starting IntelliFile Organizer...")
    
    # Check requirements
    if not check_requirements():
        sys.exit(1)
    
    # Setup directories
    setup_directories()
    
    # Import and run the app
    try:
        from app import create_app
        app = create_app()
        
        print("Application initialized successfully")
        print("Starting web server...")
        print("Open your browser and go to: http://localhost:5000")
        print("Default login: admin / admin123 or demo / demo123")
        print("Press Ctrl+C to stop the server")
        print("-" * 50)
        
        app.run(debug=True, host='0.0.0.0', port=5000)
        
    except Exception as e:
        print(f"Failed to start application: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
