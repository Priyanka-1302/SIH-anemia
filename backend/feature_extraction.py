from pathlib import Path
import cv2
import numpy as np

def extract_features_from_path(path: Path):
    img = cv2.imread(str(path))
    if img is None:
        return None
    img = cv2.resize(img, (128, 128))
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    feats = []
    for ch in cv2.split(img):
        feats.extend([float(np.mean(ch)), float(np.std(ch))])
    for ch in cv2.split(hsv):
        feats.extend([float(np.mean(ch)), float(np.std(ch))])
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    feats.extend([float(np.mean(gray)), float(np.std(gray)), float(cv2.Laplacian(gray, cv2.CV_64F).var())])
    return np.array(feats, dtype=np.float32)
