"""routes/chatbot.py — POST /api/chatbot (rate-limited, OpenRouter with canned fallback)"""

import os
import json
import time
import threading

import requests
from flask import Blueprint, request, jsonify

from config import LOCATION_NAMES
from services.broadcaster import get_last_broadcast

bp = Blueprint("chatbot", __name__)

MOCK_MODE       = os.getenv("MOCK_MODE", "false").lower() in ("1", "true", "yes")
MOCK_DIR        = os.path.join(os.path.dirname(os.path.dirname(__file__)), "mock_data")
OPENROUTER_KEY  = os.getenv("OPENROUTER_API_KEY", "")

_OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
_MODEL          = "deepseek/deepseek-v4-flash:free"

if OPENROUTER_KEY:
    print(f"[Chatbot] OpenRouter ready — model: {_MODEL}")
else:
    print("[Chatbot] OPENROUTER_API_KEY not set — will use canned responses only")

# ── Rate limiting: 1 req / 2 s per IP ────────────────────────────────────────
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
            for k in [k for k, v in _rl_store.items() if v < cutoff]:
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
            "Use the Route AI panel for AI-optimized alternatives."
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


def _build_system_prompt(broadcast: dict) -> str:
    context = "\n".join(
        f"{loc}: {d['level']} (CI={d['congestion_index']:.2f}, speed={d['speed_kmh']} km/h)"
        for loc, d in broadcast.items()
    )
    return (
        "You are a Delhi NCR traffic assistant for SmartTraffic. "
        "Your AI model predicts congestion 33 minutes ahead using LSTM + XGBoost.\n\n"
        "Live traffic data:\n" + context + "\n\n"
        "Rules: Be concise (2-3 sentences). Use numbers from the data. "
        "Always mention predictions are '33 minutes ahead'. "
        "Never mention OpenAI, GPT, Gemini, or any AI provider name."
    )


def _call_openrouter(message: str, broadcast: dict) -> str:
    """Call OpenRouter API. Returns reply text or raises on failure."""
    headers = {
        "Authorization": f"Bearer {OPENROUTER_KEY}",
        "Content-Type":  "application/json",
        "HTTP-Referer":  "https://smarttraffic-delhi.app",
        "X-Title":       "SmartTraffic Delhi NCR",
    }
    payload = {
        "model": _MODEL,
        "messages": [
            {"role": "system", "content": _build_system_prompt(broadcast)},
            {"role": "user",   "content": message},
        ],
        "max_tokens":  200,
        "temperature": 0.4,
    }
    resp = requests.post(_OPENROUTER_URL, headers=headers, json=payload, timeout=10)
    resp.raise_for_status()
    data    = resp.json()
    message = data["choices"][0]["message"]
    # Some reasoning models set content=None and put the answer in reasoning
    content = message.get("content") or message.get("reasoning") or ""
    if not content:
        raise ValueError("Empty response from model")
    return content.strip()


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
            "response":          "System is initializing, please retry in a few seconds.",
            "source":            "system",
            "location_detected": None,
        })

    location_detected = _detect_location(message)
    reply  = None
    source = "canned"

    # ── Try OpenRouter ────────────────────────────────────────────────────────
    if OPENROUTER_KEY:
        try:
            reply  = _call_openrouter(message, broadcast)
            source = "openrouter"
        except Exception as exc:
            print(f"[Chatbot] OpenRouter error: {exc} — falling back to canned")
            reply = None

    # ── Canned fallback ───────────────────────────────────────────────────────
    if not reply:
        reply  = _canned_response(message, broadcast)
        source = "canned"

    return jsonify({
        "response":          reply,
        "source":            source,
        "location_detected": location_detected,
    })
