"""routes/history.py — GET /api/history, GET /api/stats"""

import os
import json
import datetime
from flask import Blueprint, request, jsonify
from sqlalchemy import func

from config import LOCATIONS
from database import SessionLocal, Prediction

bp = Blueprint("history", __name__)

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


@bp.route("/api/history", methods=["GET"])
def history():
    if MOCK_MODE:
        return _serve_mock("history.json")

    location = _validate_location(request.args.get("location", "Connaught Place"))
    try:
        hours = max(1, min(int(request.args.get("hours", 24)), 168))
    except (ValueError, TypeError):
        hours = 24

    since = datetime.datetime.utcnow() - datetime.timedelta(hours=hours)
    db    = SessionLocal()
    series = []
    try:
        rows = (
            db.query(Prediction)
            .filter(Prediction.location == location, Prediction.created_at >= since)
            .order_by(Prediction.created_at.asc())
            .all()
        )
        series = [
            {
                "ts":               row.created_at.isoformat() + "Z",
                "congestion_index": row.cong_index,
                "level":            row.level,
                "level_label":      row.level_label,
                "confidence":       row.confidence,
            }
            for row in rows
        ]
    except Exception as exc:
        print(f"[History] DB unavailable: {exc}")
    finally:
        db.close()

    return jsonify({
        "location": location,
        "hours":    hours,
        "count":    len(series),
        "series":   series,
    })


@bp.route("/api/stats", methods=["GET"])
def stats():
    if MOCK_MODE:
        return _serve_mock("stats.json")

    db = SessionLocal()
    total          = 0
    very_high_pct  = 0.0
    location_stats = []
    try:
        total = db.query(func.count(Prediction.id)).scalar() or 0

        agg_rows = (
            db.query(
                Prediction.location,
                func.avg(Prediction.cong_index).label("avg_ci"),
                func.count(Prediction.id).label("total"),
            )
            .group_by(Prediction.location)
            .all()
        )

        vh_rows = (
            db.query(
                Prediction.location,
                func.count(Prediction.id).label("vh_count"),
            )
            .filter(Prediction.level == 3)
            .group_by(Prediction.location)
            .all()
        )
        vh_map = {r.location: r.vh_count for r in vh_rows}

        for row in agg_rows:
            vh_count = vh_map.get(row.location, 0)
            location_stats.append({
                "location":      row.location,
                "avg_ci":        round(float(row.avg_ci or 0), 4),
                "readings":      row.total,
                "very_high_pct": round(vh_count / max(row.total, 1) * 100, 1),
            })

        location_stats.sort(key=lambda x: x["avg_ci"], reverse=True)

        very_high_total = db.query(func.count(Prediction.id)).filter(Prediction.level == 3).scalar() or 0
        very_high_pct   = round(very_high_total / max(total, 1) * 100, 1)

    except Exception as exc:
        print(f"[Stats] DB unavailable: {exc}")
    finally:
        db.close()

    return jsonify({
        "total_predictions":  total,
        "very_high_pct":      very_high_pct,
        "worst_locations":    location_stats[:5],
        "all_location_stats": location_stats,
    })
