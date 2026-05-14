"""routes/predict.py — POST /api/predict"""

import os
import json
from flask import Blueprint, request, jsonify

from config import LOCATIONS
from services.broadcaster import get_last_broadcast
from services.predictor import get_model_name

bp = Blueprint("predict", __name__)

MOCK_MODE = os.getenv("MOCK_MODE", "false").lower() in ("1", "true", "yes")
MOCK_DIR  = os.path.join(os.path.dirname(os.path.dirname(__file__)), "mock_data")


def _validate_location(loc: str) -> str:
    return loc if loc in LOCATIONS else "Connaught Place"


def _serve_mock(filename: str):
    path = os.path.join(MOCK_DIR, filename)
    if os.path.exists(path):
        with open(path) as f:
            return jsonify(json.load(f))
    return jsonify({"error": "Mock file not found"}), 500


@bp.route("/api/predict", methods=["POST"])
def predict():
    data     = request.get_json(silent=True) or {}
    location = _validate_location(data.get("location", "Connaught Place"))

    if MOCK_MODE:
        return _serve_mock("predict.json")

    broadcast = get_last_broadcast()
    if not broadcast:
        return jsonify({"error": "Initializing, retry in 5s"}), 503

    d        = broadcast.get(location, {})
    lat, lng = LOCATIONS[location]

    return jsonify({
        "location":         location,
        "level":            d.get("level"),
        "level_int":        d.get("level_int"),
        "level_proba":      d.get("level_proba"),
        "congestion_index": d.get("congestion_index"),
        "confidence":       d.get("confidence"),
        "speed_kmh":        d.get("speed_kmh"),
        "color":            d.get("color"),
        "lat":              lat,
        "lng":              lng,
        "model":            get_model_name(),
        "ts":               d.get("ts"),
    })
