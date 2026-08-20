from datetime import datetime
from pathlib import Path
import sqlite3

import cv2
import joblib
import numpy as np
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware

BASE = Path(__file__).resolve().parent
MODEL_PATH = BASE / "models" / "anemia_rf.pkl"
DB_PATH = BASE / "anemia.db"

app = FastAPI(title="AnemiaCheck AI API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def init_db():
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        """CREATE TABLE IF NOT EXISTS screenings(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at TEXT NOT NULL,
        risk TEXT NOT NULL
    )"""
    )
    conn.commit()
    conn.close()

def image_quality_ok(img: np.ndarray) -> tuple[bool, str]:
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    if cv2.Laplacian(gray, cv2.CV_64F).var() < 55:
        return False, "Image is too blurry. Please retake in steadier light."
    if gray.mean() < 40:
        return False, "Image is too dark. Please use better lighting."
    return True, ""

def detect_and_crop_conjunctiva(img: np.ndarray) -> np.ndarray | None:
    h, w = img.shape[:2]
    crop = img[int(h * 0.45): int(h * 0.85), int(w * 0.15): int(w * 0.85)]
    if crop.size == 0:
        return None
    return cv2.resize(crop, (128, 128))

def extract_features(img: np.ndarray) -> np.ndarray:
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    channels = cv2.split(img)
    feats = []
    for ch in channels:
        feats.extend([float(np.mean(ch)), float(np.std(ch))])
    for ch in cv2.split(hsv):
        feats.extend([float(np.mean(ch)), float(np.std(ch))])
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    feats.extend([float(np.mean(gray)), float(np.std(gray)), float(cv2.Laplacian(gray, cv2.CV_64F).var())])
    return np.array(feats, dtype=np.float32).reshape(1, -1)

def heuristic_risk(features: np.ndarray) -> str:
    mean_red = float(features[0, 0])
    mean_green = float(features[0, 2])
    return "higher" if mean_red > mean_green else "lower"

@app.on_event("startup")
def startup():
    init_db()

@app.post("/screen")
async def screen(file: UploadFile = File(...)):
    raw = await file.read()
    arr = np.frombuffer(raw, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(status_code=400, detail="Invalid image file.")

    ok, message = image_quality_ok(img)
    if not ok:
        raise HTTPException(status_code=400, detail=message)

    crop = detect_and_crop_conjunctiva(img)
    if crop is None:
        raise HTTPException(status_code=400, detail="No conjunctiva region detected. Please retake the photo.")

    features = extract_features(crop)
    if MODEL_PATH.exists():
        model = joblib.load(MODEL_PATH)
        risk = "higher" if int(model.predict(features)[0]) == 1 else "lower"
    else:
        risk = heuristic_risk(features)
    conn = sqlite3.connect(DB_PATH)
    conn.execute("INSERT INTO screenings(created_at, risk) VALUES (?, ?)", (datetime.utcnow().isoformat(), risk))
    conn.commit()
    conn.close()
    return {
        "risk": risk,
        "message": "A blood test is recommended for confirmation." if risk == "higher" else "This is a lower-risk screening result, but only a blood test can confirm anemia."
    }
