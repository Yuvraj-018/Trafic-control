"""
backend/config.py
SmartTraffic Delhi NCR — Central configuration.

All 16 monitored locations with coordinates, precomputed haversine
distance matrix, mock congestion values for demo safety, and
runtime constants consumed by predictor, broadcaster, and routes.
"""

import math
from typing import Dict, Tuple

# ─────────────────────────────────────────────────────────────
# RUNTIME CONSTANTS
# ─────────────────────────────────────────────────────────────
SEQ_LEN          = 3       # must match pipeline SEQ_LEN
N_FEATURES       = 16      # must match pipeline FEATURE_COLS count
BROADCAST_INTERVAL = 30    # seconds between WebSocket broadcast cycles

# ─────────────────────────────────────────────────────────────
# LABEL MAPS
# ─────────────────────────────────────────────────────────────
LABEL_NAMES  = {0: "Low", 1: "Medium", 2: "High", 3: "Very High"}
LABEL_COLORS = {
    0: "#22c55e",   # green      (Low)
    1: "#f59e0b",   # amber      (Medium)
    2: "#f97316",   # orange     (High)
    3: "#ef4444",   # red        (Very High)
}
WEATHER_MAP = {"Clear": 0, "Cloudy": 1, "Fog": 2, "Rain": 3, "Heavy Rain": 4}

# ─────────────────────────────────────────────────────────────
# LOCATIONS — (lat, lon) for all 16 Delhi NCR monitoring points
# ─────────────────────────────────────────────────────────────
LOCATIONS: Dict[str, Tuple[float, float]] = {
    "Akshardham Route":    (28.6127, 77.2773),
    "Botanical Garden":    (28.5665, 77.3270),
    "Connaught Place":     (28.6315, 77.2167),
    "Cyber Hub Gurgaon":   (28.4949, 77.0886),
    "DND Flyway":          (28.5618, 77.2975),
    "Dwarka Sector 21":    (28.5528, 77.0577),
    "Greater Noida West":  (28.6043, 77.4315),
    "IGI Airport T3":      (28.5562, 77.1000),
    "India Gate":          (28.6129, 77.2295),
    "Karol Bagh":          (28.6524, 77.1903),
    "Lajpat Nagar":        (28.5676, 77.2434),
    "MG Road Gurgaon":     (28.4808, 77.0930),
    "Pari Chowk":          (28.4713, 77.5040),
    "Sector 18 Noida":     (28.5707, 77.3219),
    "Sector 62 Noida":     (28.6270, 77.3659),
    "Vaishali Ghaziabad":  (28.6453, 77.3406),
}

LOCATION_NAMES = list(LOCATIONS.keys())


# ─────────────────────────────────────────────────────────────
# HAVERSINE DISTANCE MATRIX — precomputed at import time (km)
# ─────────────────────────────────────────────────────────────
def _haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in kilometres."""
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    return R * 2 * math.asin(math.sqrt(a))


DISTANCE_MATRIX: Dict[str, Dict[str, float]] = {}
for _loc_a, _coords_a in LOCATIONS.items():
    DISTANCE_MATRIX[_loc_a] = {}
    for _loc_b, _coords_b in LOCATIONS.items():
        DISTANCE_MATRIX[_loc_a][_loc_b] = round(
            _haversine(_coords_a[0], _coords_a[1], _coords_b[0], _coords_b[1]), 2
        )


# ─────────────────────────────────────────────────────────────
# MOCK CONGESTION — realistic per-location defaults for demo safety
# Used when model is unavailable or warming up
# ─────────────────────────────────────────────────────────────
MOCK_CONGESTION: Dict[str, dict] = {
    "Akshardham Route":   {"level": 2, "cong_index": 0.72, "confidence": 0.81},
    "Botanical Garden":   {"level": 1, "cong_index": 0.45, "confidence": 0.88},
    "Connaught Place":    {"level": 2, "cong_index": 0.78, "confidence": 0.85},
    "Cyber Hub Gurgaon":  {"level": 3, "cong_index": 0.91, "confidence": 0.79},
    "DND Flyway":         {"level": 1, "cong_index": 0.38, "confidence": 0.90},
    "Dwarka Sector 21":   {"level": 1, "cong_index": 0.42, "confidence": 0.87},
    "Greater Noida West": {"level": 0, "cong_index": 0.22, "confidence": 0.93},
    "IGI Airport T3":     {"level": 2, "cong_index": 0.69, "confidence": 0.82},
    "India Gate":         {"level": 2, "cong_index": 0.75, "confidence": 0.84},
    "Karol Bagh":         {"level": 3, "cong_index": 0.88, "confidence": 0.77},
    "Lajpat Nagar":       {"level": 2, "cong_index": 0.66, "confidence": 0.83},
    "MG Road Gurgaon":    {"level": 3, "cong_index": 0.85, "confidence": 0.80},
    "Pari Chowk":         {"level": 0, "cong_index": 0.19, "confidence": 0.94},
    "Sector 18 Noida":    {"level": 1, "cong_index": 0.51, "confidence": 0.86},
    "Sector 62 Noida":    {"level": 1, "cong_index": 0.47, "confidence": 0.89},
    "Vaishali Ghaziabad": {"level": 0, "cong_index": 0.28, "confidence": 0.91},
}

# ─────────────────────────────────────────────────────────────
# FEATURE COLUMNS — must exactly match pipeline FEATURE_COLS
# ─────────────────────────────────────────────────────────────
FEATURE_COLS = [
    "Traffic Volume", "Avg Speed (km/h)", "Rain(mm)",
    "accident_flag", "event_flag", "Public Transport Density", "weather_enc",
    "hour_sin", "hour_cos", "dow_sin", "dow_cos",
    "is_morning_peak", "is_evening_peak", "is_weekend",
    "vol_roll3_mean", "congestion_index",
]
assert len(FEATURE_COLS) == N_FEATURES, f"FEATURE_COLS has {len(FEATURE_COLS)} entries, expected {N_FEATURES}"
