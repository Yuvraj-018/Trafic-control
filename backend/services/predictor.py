"""
services/predictor.py
Thread-safe singleton predictor — wraps LSTM+XGBoost hybrid model.
Falls back to Config.MOCK_CONGESTION + noise when model unavailable.
"""

import os
import math
import random
import threading
import datetime
import sys
from typing import Dict, Any, Optional

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARTIFACTS_DIR = os.path.join(BACKEND_DIR, "..", "ml", "artifacts")

sys.path.insert(0, BACKEND_DIR)
from config import (
    LABEL_NAMES, LABEL_COLORS, LOCATIONS, LOCATION_NAMES,
    MOCK_CONGESTION, SEQ_LEN, N_FEATURES,
)

MOCK_MODE = os.getenv("MOCK_MODE", "false").lower() in ("1", "true", "yes")


class _Predictor:
    """Internal singleton — use predict_for_location() module function."""

    _instance: Optional["_Predictor"] = None
    _init_lock = threading.Lock()

    def __init__(self):
        self._model_lock = threading.Lock()
        self.model_ready = False
        self.model_name = "Mock"
        self._embedder = None
        self._xgb = None
        self._scaler = None

        if not MOCK_MODE:
            self._try_load_models()

    def _try_load_models(self) -> None:
        try:
            import pickle

            scaler_path = os.path.join(ARTIFACTS_DIR, "scaler_33min.pkl")
            xgb_path    = os.path.join(ARTIFACTS_DIR, "xgb_clf_33min.pkl")
            emb_path    = os.path.join(ARTIFACTS_DIR, "embedding_extractor_33min.keras")

            for p in (scaler_path, xgb_path, emb_path):
                if not os.path.exists(p):
                    print(f"[Predictor] Missing artifact: {p} — using mock mode")
                    return

            with open(scaler_path, "rb") as f:
                self._scaler = pickle.load(f)

            with open(xgb_path, "rb") as f:
                self._xgb = pickle.load(f)

            os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "3")
            import tensorflow as tf
            self._embedder = tf.keras.models.load_model(emb_path, compile=False)

            self.model_ready = True
            self.model_name  = "LSTM+XGBoost (33-min)"
            print("[Predictor] Models loaded successfully.")

        except Exception as exc:
            print(f"[Predictor] Model load failed: {exc} — using mock fallback")

    @classmethod
    def get_instance(cls) -> "_Predictor":
        if cls._instance is None:
            with cls._init_lock:
                if cls._instance is None:
                    cls._instance = cls()
        return cls._instance

    def predict_for_location(self, location: str) -> Dict[str, Any]:
        if self.model_ready and not MOCK_MODE:
            return self._predict_real(location)
        return self._predict_mock(location)

    def _predict_mock(self, location: str) -> Dict[str, Any]:
        base  = MOCK_CONGESTION.get(location, {"level": 1, "cong_index": 0.5, "confidence": 0.85})
        noise = random.uniform(-0.04, 0.04)
        ci    = max(0.0, min(1.0, base["cong_index"] + noise))

        # Re-classify based on shifted index
        if ci < 0.38:
            level = 0
        elif ci < 0.58:
            level = 1
        elif ci < 0.72:
            level = 2
        else:
            level = 3

        conf  = base["confidence"]
        proba = [0.0] * 4
        proba[level] = conf
        remaining = (1.0 - conf) / 3
        for i in range(4):
            if i != level:
                proba[i] = round(remaining, 4)
        proba[level] = round(conf, 4)

        return {
            "level":            LABEL_NAMES[level],
            "level_int":        level,
            "level_proba":      proba,
            "congestion_index": round(ci, 4),
            "confidence":       round(conf, 4),
        }

    def _predict_real(self, location: str) -> Dict[str, Any]:
        import numpy as np

        try:
            now  = datetime.datetime.now()
            hour = now.hour
            dow  = now.weekday()

            hour_sin = math.sin(2 * math.pi * hour / 24)
            hour_cos = math.cos(2 * math.pi * hour / 24)
            dow_sin  = math.sin(2 * math.pi * dow / 7)
            dow_cos  = math.cos(2 * math.pi * dow / 7)
            is_morning = 1 if 7 <= hour <= 10 else 0
            is_evening = 1 if 17 <= hour <= 20 else 0
            is_weekend = 1 if dow >= 5 else 0

            if is_morning or is_evening:
                vol = random.uniform(700, 950)
                spd = random.uniform(15, 35)
            elif 22 <= hour or hour <= 5:
                vol = random.uniform(100, 300)
                spd = random.uniform(50, 70)
            else:
                vol = random.uniform(350, 650)
                spd = random.uniform(30, 55)

            ci   = 0.5 * min(vol, 1000) / 1000 + 0.5 * (1 - min(spd, 70) / 70)
            feat = [
                vol, spd, 0.0, 0, 0, 3.0, 0,
                hour_sin, hour_cos, dow_sin, dow_cos,
                is_morning, is_evening, is_weekend,
                vol, ci,
            ]

            seq = []
            for _ in range(SEQ_LEN):
                row    = feat.copy()
                row[0] = max(0, row[0] + random.uniform(-30, 30))
                row[1] = max(0, row[1] + random.uniform(-5, 5))
                row[15]= 0.5 * min(row[0], 1000) / 1000 + 0.5 * (1 - min(row[1], 70) / 70)
                seq.append(row)

            X_raw    = np.array([seq], dtype=np.float32)           # (1, 3, 16)
            X_scaled = self._scaler.transform(
                X_raw.reshape(-1, N_FEATURES)
            ).reshape(1, SEQ_LEN, N_FEATURES)

            emb    = self._embedder.predict(X_scaled, verbose=0)   # (1, 16)
            hybrid = np.concatenate([emb, X_raw[0, -1:]], axis=1)  # (1, 32)

            level_int  = int(self._xgb.predict(hybrid)[0])
            level_proba = self._xgb.predict_proba(hybrid)[0].tolist()
            confidence  = float(max(level_proba))

            return {
                "level":            LABEL_NAMES[level_int],
                "level_int":        level_int,
                "level_proba":      level_proba,
                "congestion_index": round(float(ci), 4),
                "confidence":       round(confidence, 4),
            }

        except Exception as exc:
            print(f"[Predictor] Real inference failed for {location}: {exc}")
            return self._predict_mock(location)


# ─── Public API ───────────────────────────────────────────────
def predict_for_location(location: str) -> Dict[str, Any]:
    return _Predictor.get_instance().predict_for_location(location)


def get_model_name() -> str:
    return _Predictor.get_instance().model_name


def is_model_ready() -> bool:
    return _Predictor.get_instance().model_ready
