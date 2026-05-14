"""
services/broadcaster.py
Background broadcast cycle — runs every 30 s, owns the single source of truth.

State:
  _last_broadcast : { location -> full prediction dict } — read by all HTTP routes
  _cached_graph   : nx.Graph weighted by congestion — used by /api/emergency-route
  _broadcast_lock : protects writes (reads are safe without lock in CPython)
"""

import os
import sys
import threading
import datetime
from typing import Dict, Any, Optional

import networkx as nx

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BACKEND_DIR)

from config import LOCATIONS, LOCATION_NAMES, LABEL_COLORS, DISTANCE_MATRIX
from services.predictor import predict_for_location

# ─── Shared state (module-level) ──────────────────────────────
_last_broadcast: Dict[str, Any] = {}
_cached_graph:   Optional[nx.Graph] = None
_broadcast_lock  = threading.Lock()

# Max graph edge distance — skip pairs > this to keep graph manageable
_MAX_EDGE_KM = 20.0


def _build_graph(results: Dict[str, Any]) -> nx.Graph:
    """Weighted undirected graph: weight = dist_km * (1 + avg_congestion_index)."""
    G = nx.Graph()
    for loc in LOCATION_NAMES:
        lat, lng = LOCATIONS[loc]
        G.add_node(loc, lat=lat, lng=lng)

    for i, loc_a in enumerate(LOCATION_NAMES):
        for loc_b in LOCATION_NAMES[i + 1:]:
            dist = DISTANCE_MATRIX[loc_a][loc_b]
            if dist > _MAX_EDGE_KM:
                continue
            ci_a = results.get(loc_a, {}).get("congestion_index", 0.5)
            ci_b = results.get(loc_b, {}).get("congestion_index", 0.5)
            weight = dist * (1 + (ci_a + ci_b) / 2)
            G.add_edge(loc_a, loc_b, weight=round(weight, 4), distance=dist)

    # Ensure graph is connected — add long edges for isolated nodes
    for loc in LOCATION_NAMES:
        if G.degree(loc) == 0:
            nearest = min(
                (l for l in LOCATION_NAMES if l != loc),
                key=lambda l: DISTANCE_MATRIX[loc][l],
            )
            dist = DISTANCE_MATRIX[loc][nearest]
            ci   = results.get(loc, {}).get("congestion_index", 0.5)
            G.add_edge(loc, nearest, weight=dist * (1 + ci), distance=dist)

    return G


def run_broadcast(socketio) -> None:
    """
    Single broadcast cycle:
      1. predict_for_location() × 16 (only place predictions are computed)
      2. Acquire lock → update _last_broadcast + _cached_graph → release
      3. socketio.emit("congestion_update", results)
      4. socketio.emit("traffic_alert", [...]) for Very High zones (max 5)
      5. bulk_insert_predictions() — swallowed on failure
    """
    global _last_broadcast, _cached_graph

    ts      = datetime.datetime.utcnow().isoformat() + "Z"
    results: Dict[str, Any] = {}

    for loc in LOCATION_NAMES:
        pred    = predict_for_location(loc)
        lat, lng = LOCATIONS[loc]
        ci       = pred["congestion_index"]
        level_int = pred["level_int"]

        results[loc] = {
            "location":         loc,
            "level":            pred["level"],
            "level_int":        level_int,
            "level_proba":      pred["level_proba"],
            "congestion_index": ci,
            "confidence":       pred["confidence"],
            "speed_kmh":        round((1 - ci) * 70),
            "color":            LABEL_COLORS[level_int],
            "intensity":        round(ci, 4),
            "lat":              lat,
            "lng":              lng,
            "ts":               ts,
        }

    new_graph = _build_graph(results)

    with _broadcast_lock:
        _last_broadcast = results
        _cached_graph   = new_graph

    # ── WebSocket emissions ────────────────────────────────────
    try:
        socketio.emit("congestion_update", results)
    except Exception as exc:
        print(f"[Broadcaster] congestion_update emit failed: {exc}")

    alerts = [
        {
            "location":         loc,
            "level":            data["level"],
            "congestion_index": data["congestion_index"],
            "message":          f"Very High congestion at {loc}. Expect severe delays.",
            "ts":               ts,
        }
        for loc, data in results.items()
        if data["level_int"] == 3
    ]
    if alerts:
        try:
            socketio.emit("traffic_alert", alerts[:5])
        except Exception as exc:
            print(f"[Broadcaster] traffic_alert emit failed: {exc}")

    # ── PostgreSQL persistence (non-critical, skipped in MOCK_MODE) ──
    if not os.getenv("MOCK_MODE", "false").lower() in ("1", "true", "yes"):
        try:
            from database import bulk_insert_predictions
            bulk_insert_predictions(results)
        except Exception as exc:
            print(f"[Broadcaster] DB insert skipped: {exc}")

    print(f"[Broadcaster] Cycle at {ts} — {len(results)} locations, "
          f"{len(alerts)} Very High alerts.")


# ─── Getters used by all HTTP routes ──────────────────────────
def get_last_broadcast() -> Dict[str, Any]:
    return _last_broadcast


def get_cached_graph() -> Optional[nx.Graph]:
    return _cached_graph
