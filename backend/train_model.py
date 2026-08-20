from pathlib import Path
import joblib
import cv2
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix
from sklearn.model_selection import train_test_split

from feature_extraction import extract_features_from_path

BASE = Path(__file__).resolve().parent
DATASET = BASE / "dataset"
MODELS = BASE / "models"
MODELS.mkdir(exist_ok=True)

def load_samples():
    X, y = [], []
    for label_dir, label in [("lower", 0), ("higher", 1)]:
        for path in (DATASET / label_dir).glob("*"):
            if path.suffix.lower() not in [".jpg", ".jpeg", ".png"]:
                continue
            feats = extract_features_from_path(path)
            if feats is not None:
                X.append(feats)
                y.append(label)
    return np.array(X), np.array(y)

def main():
    X, y = load_samples()
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    model = RandomForestClassifier(n_estimators=200, random_state=42, class_weight="balanced")
    model.fit(X_train, y_train)
    pred = model.predict(X_test)
    print("accuracy", accuracy_score(y_test, pred))
    print("precision", precision_score(y_test, pred))
    print("recall", recall_score(y_test, pred))
    print("f1", f1_score(y_test, pred))
    print("confusion_matrix\n", confusion_matrix(y_test, pred))
    joblib.dump(model, MODELS / "anemia_rf.pkl")

if __name__ == "__main__":
    main()
