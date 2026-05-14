"""routes/emergency.py — POST /api/emergency-route"""

import os
import json
from flask import Blueprint, request, jsonify
import networkx as nx

from config import LOCATIONS, DISTANCE_MATRIX
from services.broadcaster import get_cached_graph

bp = Blueprint("emergency", __name__)

MOCK_MODE = os.getenv("MOCK_MODE", "false").lower() in ("1", "true", "yes")
MOCK_DIR  = os.path.join(os.path.dirname(os.path.dirname(__file__)), "mock_data")

_EMERGENCY_SPEED_KMH = 60.0


def _validate_location(loc: str) -> str:
    return loc if loc in LOCATIONS else "Connaught Place"


def _serve_mock(filename: str):
    path = os.path.join(MOCK_DIR, filename)
    if os.path.exists(path):
        with open(path) as f:
            return jsonify(json.load(f))
    return jsonify({"error": "Mock file not found"}), 500


def _path_distance(path: list, G: nx.Graph) -> float:
    total = 0.0
    for i in range(len(path) - 1):
        a, b = path[i], path[i + 1]
        if G.has_edge(a, b):
            total += G[a][b].get("distance", 1.0)
        else:
            total += DISTANCE_MATRIX.get(a, {}).get(b, 5.0)
    return total


@bp.route("/api/emergency-route", methods=["POST"])
def emergency_route():
    data   = request.get_json(silent=True) or {}
    origin = _validate_location(data.get("origin", "IGI Airport T3"))
    dest   = _validate_location(data.get("destination", "Connaught Place"))

    if MOCK_MODE:
        return _serve_mock("emergency_route.json")

    G = get_cached_graph()
    if G is None:
        return jsonify({"error": "Graph not ready, retry in 5s"}), 503

    try:
        path = nx.dijkstra_path(G, origin, dest, weight="weight")
    except (nx.NetworkXNoPath, nx.NodeNotFound):
        path = [origin, dest]

    path_coords      = [[LOCATIONS[loc][0], LOCATIONS[loc][1]] for loc in path]
    preempt_signals  = path[1:-1]
    total_dist       = _path_distance(path, G)
    eta_min          = round(total_dist / _EMERGENCY_SPEED_KMH * 60, 1)

    return jsonify({
        "origin":          origin,
        "destination":     dest,
        "path":            path,
        "path_coords":     path_coords,
        "preempt_signals": preempt_signals,
        "eta_min":         eta_min,
        "distance_km":     round(total_dist, 2),
    })
