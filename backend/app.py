"""
app.py — SmartTraffic Delhi NCR — Flask + SocketIO entry point.

Architecture:
  - APScheduler fires run_broadcast() every 30 s
  - All HTTP routes read from _last_broadcast (zero prediction compute)
  - use_reloader=False prevents APScheduler double-start in debug mode
"""

import os
import sys

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BACKEND_DIR)

from dotenv import load_dotenv
load_dotenv()

import json
from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from flask_socketio import SocketIO, emit

_ML_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ml', 'artifacts')

from apscheduler.schedulers.background import BackgroundScheduler

from config import BROADCAST_INTERVAL
from database import init_db

# ─── App + extensions ─────────────────────────────────────────
app      = Flask(__name__)
CORS(app, origins="*")
socketio = SocketIO(app, cors_allowed_origins="*", async_mode="eventlet")

# ─── Register blueprints ──────────────────────────────────────
from routes.predict    import bp as predict_bp
from routes.heatmap    import bp as heatmap_bp
from routes.routes_api import bp as routes_bp
from routes.signal     import bp as signal_bp
from routes.emergency  import bp as emergency_bp
from routes.chatbot    import bp as chatbot_bp
from routes.history    import bp as history_bp

app.register_blueprint(predict_bp)
app.register_blueprint(heatmap_bp)
app.register_blueprint(routes_bp)
app.register_blueprint(signal_bp)
app.register_blueprint(emergency_bp)
app.register_blueprint(chatbot_bp)
app.register_blueprint(history_bp)

# ─── WebSocket events ─────────────────────────────────────────
from services.broadcaster import get_last_broadcast, run_broadcast


@socketio.on("connect")
def on_connect():
    broadcast = get_last_broadcast()
    if broadcast:
        emit("congestion_update", broadcast)   # emit to connecting client only
    print("[WS] Client connected")


@socketio.on("disconnect")
def on_disconnect():
    print("[WS] Client disconnected")


# ─── ML artifact routes ───────────────────────────────────────
@app.route("/api/ml-metrics")
def ml_metrics():
    for fname in ("eval_metrics_33min.json", "eval_metrics.json"):
        path = os.path.join(_ML_DIR, fname)
        if os.path.exists(path):
            with open(path) as f:
                return jsonify(json.load(f))
    return jsonify({"error": "metrics not found"}), 404


@app.route("/api/ml-artifact/<filename>")
def ml_artifact(filename):
    allowed = {"feature_importance.png", "confusion_matrix.png", "training_curve.png"}
    if filename not in allowed:
        return jsonify({"error": "not found"}), 404
    return send_from_directory(_ML_DIR, filename)


# ─── Health check ─────────────────────────────────────────────
@app.route("/health")
def health():
    from services.predictor import is_model_ready, get_model_name
    return jsonify({
        "status":      "ok",
        "model":       get_model_name(),
        "model_ready": is_model_ready(),
        "broadcast_ready": bool(get_last_broadcast()),
    })


# ─── Entry point ──────────────────────────────────────────────
MOCK_MODE = os.getenv("MOCK_MODE", "false").lower() in ("1", "true", "yes")

if __name__ == "__main__":
    if not MOCK_MODE:
        try:
            init_db()
        except Exception as exc:
            print(f"[App] DB init failed (no PostgreSQL?): {exc}")
            print("[App] Continuing without DB — history/stats endpoints will fail")

    scheduler = BackgroundScheduler(daemon=True)

    # Guard: prevent double-start when Flask debug reloader forks
    if os.environ.get("WERKZEUG_RUN_MAIN") != "true" or not app.debug:
        scheduler.add_job(
            func=lambda: run_broadcast(socketio),
            trigger="interval",
            seconds=BROADCAST_INTERVAL,
            id="broadcaster",
            replace_existing=True,
            max_instances=1,
        )
        scheduler.start()
        print(f"[App] Scheduler started — broadcast every {BROADCAST_INTERVAL}s")

        # Fire once immediately so HTTP routes have data on first request
        run_broadcast(socketio)

    try:
        socketio.run(
            app,
            host="0.0.0.0",
            port=int(os.getenv("PORT", 5000)),
            debug=False,
            use_reloader=False,
        )
    finally:
        if scheduler.running:
            scheduler.shutdown(wait=False)
