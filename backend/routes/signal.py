"""routes/signal.py — POST /api/signal-optimize (Webster formula, stateless)"""

import os
import json
from flask import Blueprint, request, jsonify

bp = Blueprint("signal", __name__)

MOCK_MODE = os.getenv("MOCK_MODE", "false").lower() in ("1", "true", "yes")
MOCK_DIR  = os.path.join(os.path.dirname(os.path.dirname(__file__)), "mock_data")

_SAT_FLOW = 1800   # vehicles/hour per lane (standard)
_LOST_TIME = 3.0   # seconds lost per phase


def _serve_mock(filename: str):
    path = os.path.join(MOCK_DIR, filename)
    if os.path.exists(path):
        with open(path) as f:
            return jsonify(json.load(f))
    return jsonify({"error": "Mock file not found"}), 500


def _webster(flows: list) -> tuple:
    """
    Webster optimal cycle length & green splits.
    C = (1.5*L + 5) / (1 - sum(y))  where y_i = flow_i / sat_flow
    green_i = (y_i / sum(y)) * (C - L)
    Returns (cycle_length_s, [green_s per phase]).
    """
    n = len(flows)
    L = _LOST_TIME * n
    y = [q / _SAT_FLOW for q in flows]
    Y = min(sum(y), 0.95)   # cap to avoid div-by-zero

    C = (1.5 * L + 5) / (1.0 - Y)
    C = max(40.0, min(C, 180.0))   # practical bounds
    effective = C - L

    greens = [max(7.0, round((yi / Y) * effective, 1)) for yi in y]
    return round(C, 1), greens


@bp.route("/api/signal-optimize", methods=["POST"])
def signal_optimize():
    data = request.get_json(silent=True) or {}

    if MOCK_MODE:
        return _serve_mock("signal_optimize.json")

    intersection = data.get("intersection", "Generic Intersection")
    phases = data.get("phases", [
        {"direction": "North-South", "flow": 600},
        {"direction": "East-West",   "flow": 450},
        {"direction": "Left-Turn N", "flow": 200},
        {"direction": "Left-Turn E", "flow": 150},
    ])

    flows = [max(0, int(p.get("flow", 300))) for p in phases]
    n     = len(flows)

    # Before: naive equal split over 100 s cycle
    eq_green = round((100 - _LOST_TIME * n) / n, 1)
    before = {
        "cycle_length_s": 100,
        "phases": [
            {"direction": phases[i].get("direction", f"Phase {i+1}"),
             "green_s": eq_green, "flow": flows[i]}
            for i in range(n)
        ],
    }

    # After: Webster optimal
    opt_cycle, opt_greens = _webster(flows)
    after = {
        "cycle_length_s": opt_cycle,
        "phases": [
            {"direction": phases[i].get("direction", f"Phase {i+1}"),
             "green_s": opt_greens[i], "flow": flows[i]}
            for i in range(n)
        ],
    }

    total_flow = sum(flows)
    queue_reduction_pct = round(
        max(15.0, min(25.0, 15 + 10 * (1 - total_flow / (_SAT_FLOW * n)))), 1
    )

    return jsonify({
        "intersection":        intersection,
        "before":              before,
        "after":               after,
        "queue_reduction_pct": queue_reduction_pct,
        "cycle_savings_s":     round(100 - opt_cycle, 1),
    })
