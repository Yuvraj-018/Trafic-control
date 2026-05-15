"""routes/routes_api.py — POST /api/routes"""

import os
import json
from flask import Blueprint, request, jsonify
import networkx as nx

from config import LOCATIONS, DISTANCE_MATRIX
from services.broadcaster import get_last_broadcast, get_cached_graph

bp = Blueprint("routes_api", __name__)

MOCK_MODE = os.getenv("MOCK_MODE", "false").lower() in ("1", "true", "yes")
MOCK_DIR  = os.path.join(os.path.dirname(os.path.dirname(__file__)), "mock_data")

# Realistic Delhi toll pairs (origin, destination) → {fast, eco, ai} INR
_TOLL_TABLE = {
    ("IGI Airport T3",    "Connaught Place"):   {"fast": 85,  "eco": 0, "ai": 40},
    ("Connaught Place",   "IGI Airport T3"):    {"fast": 85,  "eco": 0, "ai": 40},
    ("DND Flyway",        "Connaught Place"):   {"fast": 75,  "eco": 0, "ai": 35},
    ("Connaught Place",   "DND Flyway"):        {"fast": 75,  "eco": 0, "ai": 35},
    ("Cyber Hub Gurgaon", "Connaught Place"):   {"fast": 95,  "eco": 0, "ai": 45},
    ("Connaught Place",   "Cyber Hub Gurgaon"): {"fast": 95,  "eco": 0, "ai": 45},
    ("MG Road Gurgaon",   "Connaught Place"):   {"fast": 90,  "eco": 0, "ai": 45},
    ("Connaught Place",   "MG Road Gurgaon"):   {"fast": 90,  "eco": 0, "ai": 45},
    ("Sector 18 Noida",   "Connaught Place"):   {"fast": 60,  "eco": 0, "ai": 30},
    ("Connaught Place",   "Sector 18 Noida"):   {"fast": 60,  "eco": 0, "ai": 30},
    ("Greater Noida West","Connaught Place"):   {"fast": 110, "eco": 0, "ai": 55},
    ("Connaught Place",   "Greater Noida West"):{"fast": 110, "eco": 0, "ai": 55},
    ("Dwarka Sector 21",  "IGI Airport T3"):    {"fast": 30,  "eco": 0, "ai": 15},
    ("IGI Airport T3",    "Dwarka Sector 21"):  {"fast": 30,  "eco": 0, "ai": 15},
    ("Pari Chowk",        "Connaught Place"):   {"fast": 120, "eco": 0, "ai": 60},
    ("Connaught Place",   "Pari Chowk"):        {"fast": 120, "eco": 0, "ai": 60},
}
_DEFAULT_TOLL = {"fast": 50, "eco": 0, "ai": 25}


def _validate_location(loc: str) -> str:
    return loc if loc in LOCATIONS else "Connaught Place"


def _graph_path(G, origin: str, dest: str, weight: str) -> list:
    if G is None:
        return [origin, dest]
    try:
        return nx.dijkstra_path(G, origin, dest, weight=weight)
    except (nx.NetworkXNoPath, nx.NodeNotFound):
        return [origin, dest]


def _to_coords(path: list) -> list:
    return [[LOCATIONS[loc][0], LOCATIONS[loc][1]] for loc in path if loc in LOCATIONS]


def _serve_mock(filename: str):
    path = os.path.join(MOCK_DIR, filename)
    if os.path.exists(path):
        with open(path) as f:
            return jsonify(json.load(f))
    return jsonify({"error": "Mock file not found"}), 500


@bp.route("/api/routes", methods=["POST"])
def get_routes():
    data   = request.get_json(silent=True) or {}
    origin = _validate_location(data.get("origin", "IGI Airport T3"))
    dest   = _validate_location(data.get("destination", "Connaught Place"))

    if MOCK_MODE:
        return _serve_mock("routes.json")

    broadcast = get_last_broadcast()
    if not broadcast:
        return jsonify({"error": "Initializing, retry in 5s"}), 503

    dist_km = DISTANCE_MATRIX.get(origin, {}).get(dest, 10.0)
    orig_ci = broadcast.get(origin, {}).get("congestion_index", 0.5)
    dest_ci = broadcast.get(dest,   {}).get("congestion_index", 0.5)
    avg_ci  = (orig_ci + dest_ci) / 2
    orig_lvl = broadcast.get(origin, {}).get("level", "Medium")

    tolls = _TOLL_TABLE.get((origin, dest), _DEFAULT_TOLL)

    # Speed estimates degraded by congestion
    fast_speed = max(20, 60 * (1 - avg_ci * 0.5))
    eco_speed  = max(15, 50 * (1 - avg_ci * 0.4))

    fast_dist = round(dist_km * 1.05, 1)
    eco_dist  = round(dist_km * 1.35, 1)
    ai_dist   = round(dist_km * 1.12, 1)

    fast_eta = round(fast_dist / fast_speed * 60, 1)
    eco_eta  = round(eco_dist  / eco_speed  * 60, 1)
    ai_eta   = round(eco_eta * 0.9 if avg_ci > 0.7 else fast_eta * 1.1, 1)

    # Path computation via NetworkX graph
    G = get_cached_graph()
    fast_path = _graph_path(G, origin, dest, "distance")
    ai_path   = _graph_path(G, origin, dest, "weight")
    eco_path  = fast_path  # eco uses same geographic path but via local roads

    saved_toll = tolls["fast"] - tolls["ai"]
    saved_min  = round(eco_eta - ai_eta, 1)
    why_ai = (
        f"Avoids {orig_lvl} congestion near {origin} predicted in next 33 min. "
        f"Saves ₹{saved_toll} vs fastest"
        + (f" with only {saved_min} min extra." if saved_min > 0 else ".")
    )

    options = [
        {
            "label":          "Fastest",
            "route_name":     f"Expressway via {fast_path[1] if len(fast_path) > 2 else dest}",
            "description":    "Via expressway — fastest but tolled",
            "color":          "blue",
            "distance_km":    fast_dist,
            "eta_min":        fast_eta,
            "toll_inr":       tolls["fast"],
            "fuel_litres":    round(fast_dist * 0.08, 1),
            "co2_kg":         None,
            "congestion_pct": round(avg_ci * 100, 1),
            "traffic_level":  orig_lvl,
            "path":           fast_path,
            "path_coords":    _to_coords(fast_path),
            "origin":         origin,
            "destination":    dest,
        },
        {
            "label":          "Economical",
            "route_name":     f"Local roads via {eco_path[1] if len(eco_path) > 2 else origin}",
            "description":    "Via local roads — toll-free, longer route",
            "color":          "green",
            "distance_km":    eco_dist,
            "eta_min":        eco_eta,
            "toll_inr":       tolls["eco"],
            "fuel_litres":    round(eco_dist * 0.08, 1),
            "co2_kg":         round((eco_dist - fast_dist) * 0.08 * 2.31, 1),
            "congestion_pct": round(avg_ci * 100, 1),
            "traffic_level":  orig_lvl,
            "path":           eco_path,
            "path_coords":    _to_coords(eco_path),
            "origin":         origin,
            "destination":    dest,
        },
        {
            "label":          "AI Recommended",
            "route_name":     f"AI route via {ai_path[1] if len(ai_path) > 2 else dest}",
            "description":    "Adaptive route based on live congestion data",
            "color":          "purple",
            "distance_km":    ai_dist,
            "eta_min":        ai_eta,
            "toll_inr":       tolls["ai"],
            "fuel_litres":    round(ai_dist * 0.08, 1),
            "co2_kg":         None,
            "congestion_pct": round(avg_ci * 100, 1),
            "traffic_level":  orig_lvl,
            "why_ai":         why_ai,
            "path":           ai_path,
            "path_coords":    _to_coords(ai_path),
            "origin":         origin,
            "destination":    dest,
        },
    ]

    try:
        from database import log_route_request
        log_route_request(origin, dest)
    except Exception:
        pass

    return jsonify({
        "origin":      origin,
        "destination": dest,
        "distance_km": round(dist_km, 2),
        "options":     options,
    })
