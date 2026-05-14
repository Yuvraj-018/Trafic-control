"""routes/heatmap.py — GET /api/heatmap-data"""

import os
import json
from flask import Blueprint, jsonify

from services.broadcaster import get_last_broadcast

bp = Blueprint("heatmap", __name__)

MOCK_MODE = os.getenv("MOCK_MODE", "false").lower() in ("1", "true", "yes")
MOCK_DIR  = os.path.join(os.path.dirname(os.path.dirname(__file__)), "mock_data")


def _serve_mock(filename: str):
    path = os.path.join(MOCK_DIR, filename)
    if os.path.exists(path):
        with open(path) as f:
            return jsonify(json.load(f))
    return jsonify({"error": "Mock file not found"}), 500


@bp.route("/api/heatmap-data", methods=["GET"])
def heatmap_data():
    if MOCK_MODE:
        return _serve_mock("heatmap_data.json")

    broadcast = get_last_broadcast()
    if not broadcast:
        return jsonify({"error": "Initializing, retry in 5s"}), 503

    heatmap_points = []
    markers        = []

    for loc, data in broadcast.items():
        heatmap_points.append([data["lat"], data["lng"], data["intensity"]])
        markers.append(data)

    return jsonify({
        "heatmap_points":  heatmap_points,
        "markers":         markers,
        "total_locations": len(markers),
    })
