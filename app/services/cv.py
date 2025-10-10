from __future__ import annotations
from typing import List, Dict
from pathlib import Path
import cv2
import numpy as np


def analyze_image(path: Path) -> Dict[str, str]:
    try:
        img = cv2.imread(str(path))
        if img is None:
            return {"label": "Unknown", "hint": "Unreadable image"}
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
        faces = face_cascade.detectMultiScale(gray, 1.1, 4)
        if len(faces) > 0:
            return {"label": "Photos", "hint": f"Detected {len(faces)} face(s)"}
        # Simple color heuristic
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
        brightness = np.mean(hsv[:,:,2])
        if brightness > 200:
            return {"label": "Scans", "hint": "Bright document-like image"}
        return {"label": "Images", "hint": "Generic image"}
    except Exception:
        return {"label": "Images", "hint": "Heuristic fallback"}
