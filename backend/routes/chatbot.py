"""routes/chatbot.py — POST /api/chatbot (rate-limited, OpenAI with canned fallback)"""

import os
import json
import time
import threading
from flask import Blueprint, request, jsonify

from config import LOCATION_NAMES
from services.broadcaster import get_last_broadcast

bp = Blueprint("chatbot", __name__)

MOCK_MODE   = os.getenv("MOCK_MODE", "false").lower() in ("1", "true", "yes")
MOCK_DIR    = os.path.join(os.path.dirname(os.path.dirname(__file__)), "mock_data")
OPENAI_KEY  = os.getenv("OPENAI_API_KEY", "")

# ─── Rate limiting: 1 req / 2 s per IP ────────────────────────
_rl_lock:  threading.Lock = threading.Lock()
_rl_store: dict           = {}
_RATE_LIMIT_S = 2.0


def _is_rate_limited(ip: str) -> bool:
    now = time.monotonic()
    with _rl_lock:
        last = _rl_store.get(ip, 0.0)
        if now - last < _RATE_LIMIT_S:
            return True
        _rl_store[ip] = now
        if len(_rl_store) > 500:
            cutoff = now - 60
            stale  = [k for k, v in _rl_store.items() if v < cutoff]
            for k in stale:
                del _rl_store[k]
    return False


def _detect_location(message: str) -> str:
    msg_lower = message.lower()
    for loc in LOCATION_NAMES:
        if any(word.lower() in msg_lower for word in loc.split()):
            return loc
    return "Connaught Place"


def _canned_response(message: str, broadcast: dict) -> str:
    """Keyword-matched response using real broadcast numbers."""
    loc  = _detect_location(message)
    data = broadcast.get(loc, {})
    ci   = data.get("congestion_index", 0.5)
    lvl  = data.get("level", "Moderate")
    spd  = data.get("speed_kmh", 35)
    msg  = message.lower()

    if any(k in msg for k in ["jam", "jammed", "traffic", "congestion", "busy", "heavy"]):
        return (
            f"{loc} currently shows {lvl} congestion "
            f"(index: {ci:.2f}, avg speed: {spd} km/h). "
            f"{'Expect significant delays — consider an alternate route.' if ci > 0.65 else 'Traffic is manageable.'}"
        )
    if any(k in msg for k in ["route", "way", "path", "alternate", "go to"]):
        return (
            f"For routes via {loc}, congestion is currently {lvl}. "
            "Use /api/routes for AI-optimized turn-by-turn alternatives."
        )
    if any(k in msg for k in ["speed", "fast", "slow", "kmh", "km/h"]):
        return (
            f"Average speed near {loc} is {spd} km/h "
            f"(baseline: ~60 km/h). Congestion level: {lvl}."
        )
    if any(k in msg for k in ["accident", "incident", "crash", "emergency"]):
        return (
            f"No verified incidents logged for {loc} right now. "
            f"Current congestion index is {ci:.2f}. Drive cautiously."
        )
    if any(k in msg for k in ["weather", "rain", "fog", "visibility"]):
        return (
            "Weather conditions are integrated into the congestion predictions. "
            "Check the live heatmap for weather-adjusted congestion levels."
        )
    if any(k in msg for k in ["best time", "when", "peak", "off-peak"]):
        return (
            "Peak hours in Delhi NCR are 8–10 AM and 5–8 PM on weekdays. "
            f"Current status at {loc}: {lvl} (CI: {ci:.2f})."
        )

    return (
        f"Live status — {loc}: {lvl} congestion, "
        f"index {ci:.2f}, avg speed {spd} km/h. "
        "Ask me about congestion, routes, speed, incidents, or peak hours."
    )


def _serve_mock(filename: str):
    path = os.path.join(MOCK_DIR, filename)
    if os.path.exists(path):
        with open(path) as f:
            return jsonify(json.load(f))
    return jsonify({"error": "Mock file not found"}), 500


@bp.route("/api/chatbot", methods=["POST"])
def chatbot():
    data    = request.get_json(silent=True) or {}
    message = str(data.get("message", "")).strip()

    if MOCK_MODE:
        return _serve_mock("chatbot.json")

    ip = request.headers.get("X-Forwarded-For", request.remote_addr or "unknown").split(",")[0].strip()
    if _is_rate_limited(ip):
        return jsonify({"error": "Rate limited — 1 request per 2 seconds"}), 429

    if not message:
        return jsonify({"error": "message field is required"}), 400

    broadcast = get_last_broadcast()
    if not broadcast:
        return jsonify({
            "response": "System is initializing, please retry in a few seconds.",
            "source":   "system",
        })

    # Build context string (zero extra prediction calls)
    context = "\n".join(
        f"{loc}: {d['level']} (CI={d['congestion_index']:.2f}, speed={d['speed_kmh']} km/h)"
        for loc, d in broadcast.items()
    )

    if OPENAI_KEY:
        try:
            import openai
            client   = openai.OpenAI(api_key=OPENAI_KEY, timeout=8.0)
            response = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "You are a Delhi NCR traffic assistant. "
                            "Live traffic data:\n" + context +
                            "\nBe concise. Use actual numbers from the data."
                        ),
                    },
                    {"role": "user", "content": message},
                ],
                max_tokens=250,
            )
            return jsonify({
                "response": response.choices[0].message.content.strip(),
                "source":   "openai",
            })
        except Exception as exc:
            print(f"[Chatbot] OpenAI failed: {exc} — falling back to canned response")

    return jsonify({
        "response": _canned_response(message, broadcast),
        "source":   "canned",
    })
