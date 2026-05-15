"""
backend/database.py
SmartTraffic Delhi NCR — PostgreSQL persistence layer.

Tables
------
predictions    : one row per location per broadcast cycle
alerts         : generated when congestion >= High (level 2)
route_requests : logged whenever a route is queried

Usage
-----
    from database import init_db, bulk_insert_predictions, log_alert, log_route_request
    init_db()   # call once at app startup
"""

import os
import datetime
from typing import Dict, Any

from sqlalchemy import (
    create_engine, Column, Integer, Float, String, DateTime, Text,
    Index, event
)
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from sqlalchemy.pool import QueuePool

# ─────────────────────────────────────────────────────────────
# ENGINE
# ─────────────────────────────────────────────────────────────
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:password@localhost:5432/smarttraffic"   # override via env
)

engine = create_engine(
    DATABASE_URL,
    poolclass=QueuePool,
    pool_size=10,
    max_overflow=5,
    pool_pre_ping=True,          # drops stale connections before use
    pool_recycle=1800,           # recycle connections every 30 min
    connect_args={"connect_timeout": 5},  # fail fast if no DB server
    echo=False,                  # set True to log SQL for debugging
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ─────────────────────────────────────────────────────────────
# MODELS
# ─────────────────────────────────────────────────────────────
class Prediction(Base):
    """One prediction per location per broadcast cycle."""
    __tablename__ = "predictions"

    id           = Column(Integer, primary_key=True, autoincrement=True)
    location     = Column(String(120), nullable=False, index=True)
    level        = Column(Integer,     nullable=False)          # 0-3
    level_label  = Column(String(20),  nullable=False)          # Low/Medium/High/Very High
    cong_index   = Column(Float,       nullable=False)          # 0.0 – 1.0
    confidence   = Column(Float,       nullable=True)           # softmax max prob
    created_at   = Column(DateTime,    default=datetime.datetime.utcnow, nullable=False, index=True)

    __table_args__ = (
        Index("ix_pred_location_time", "location", "created_at"),
    )


class Alert(Base):
    """Triggered when congestion level >= 2 (High)."""
    __tablename__ = "alerts"

    id         = Column(Integer,  primary_key=True, autoincrement=True)
    type       = Column(String(50), nullable=False)      # e.g. "HIGH_CONGESTION"
    location   = Column(String(120), nullable=False, index=True)
    message    = Column(Text,     nullable=False)
    level      = Column(Integer,  nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False, index=True)


class RouteRequest(Base):
    """Logged whenever a user requests a route recommendation."""
    __tablename__ = "route_requests"

    id          = Column(Integer,  primary_key=True, autoincrement=True)
    origin      = Column(String(120), nullable=False)
    destination = Column(String(120), nullable=False)
    created_at  = Column(DateTime, default=datetime.datetime.utcnow, nullable=False, index=True)


# ─────────────────────────────────────────────────────────────
# INIT
# ─────────────────────────────────────────────────────────────
def init_db() -> None:
    """Create all tables if they don't already exist. Call once at startup."""
    Base.metadata.create_all(bind=engine)
    print("[DB] Tables verified / created.")


# ─────────────────────────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────────────────────────
def get_db() -> Session:
    """Dependency-injection helper for Flask route handlers."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def bulk_insert_predictions(results: Dict[str, Dict[str, Any]]) -> None:
    """
    Called once per broadcast cycle by broadcaster.py.

    Parameters
    ----------
    results : dict
        { location_name: {level, level_label, cong_index, confidence} }
    """
    from config import LABEL_NAMES   # avoid circular import at module level

    rows = []
    now  = datetime.datetime.utcnow()
    for location, data in results.items():
        rows.append(Prediction(
            location    = location,
            level       = data["level_int"],
            level_label = data.get("level", LABEL_NAMES.get(data.get("level_int", 0), "Unknown")),
            cong_index  = round(float(data.get("congestion_index", data.get("cong_index", 0.0))), 4),
            confidence  = round(float(data.get("confidence", 0.0)), 4),
            created_at  = now,
        ))

    if not rows:
        return

    db = SessionLocal()
    try:
        db.bulk_save_objects(rows)
        db.commit()
    except Exception as exc:
        db.rollback()
        print(f"[DB] bulk_insert_predictions failed: {exc}")
    finally:
        db.close()


def log_alert(alert_type: str, location: str, message: str, level: int = None) -> None:
    """Persist a single alert row."""
    db = SessionLocal()
    try:
        db.add(Alert(type=alert_type, location=location, message=message, level=level))
        db.commit()
    except Exception as exc:
        db.rollback()
        print(f"[DB] log_alert failed: {exc}")
    finally:
        db.close()


def log_route_request(origin: str, destination: str) -> None:
    """Persist a route lookup event."""
    db = SessionLocal()
    try:
        db.add(RouteRequest(origin=origin, destination=destination))
        db.commit()
    except Exception as exc:
        db.rollback()
        print(f"[DB] log_route_request failed: {exc}")
    finally:
        db.close()


def get_recent_predictions(limit: int = 16) -> list:
    """Return the latest prediction for each location (up to `limit` rows)."""
    db = SessionLocal()
    try:
        return (
            db.query(Prediction)
            .order_by(Prediction.created_at.desc())
            .limit(limit)
            .all()
        )
    finally:
        db.close()


def get_alert_history(hours: int = 24) -> list:
    """Return alerts from the last `hours` hours."""
    since = datetime.datetime.utcnow() - datetime.timedelta(hours=hours)
    db = SessionLocal()
    try:
        return (
            db.query(Alert)
            .filter(Alert.created_at >= since)
            .order_by(Alert.created_at.desc())
            .all()
        )
    finally:
        db.close()
