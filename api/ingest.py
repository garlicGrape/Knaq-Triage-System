"""
Ingestion script: reads devices.json and sensor_messages.json,
validates and persists all records into SQLite.
"""

import json
import logging
import os
import time
from typing import Any

from .database import get_conn

logger = logging.getLogger(__name__)

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")
DEVICES_PATH = os.path.join(DATA_DIR, "devices.json")
MESSAGES_PATH = os.path.join(DATA_DIR, "sensor_messages.json")

VALID_SEVERITIES = {"critical", "warning", "info"}
VALID_MSG_TYPES = {"reading", "alert", "recovery"}


def _load_json(path: str) -> Any:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def _ingest_devices(devices: list[dict]) -> dict[str, dict]:
    """Insert devices and return a map by device_id."""
    device_map: dict[str, dict] = {}
    with get_conn() as conn:
        for d in devices:
            try:
                conn.execute(
                    """INSERT OR IGNORE INTO devices
                       (device_id, type, company, name, location, timezone,
                        floor_count, installed_date, reading_types, alert_thresholds)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        d["device_id"],
                        d["type"],
                        d["company"],
                        d["name"],
                        d["location"],
                        d["timezone"],
                        d.get("floor_count"),
                        d.get("installed_date"),
                        json.dumps(d.get("reading_types", [])),
                        json.dumps(d.get("alert_thresholds", {})),
                    ),
                )
                device_map[d["device_id"]] = d
            except Exception as e:
                logger.warning("Failed to insert device %s: %s", d.get("device_id"), e)
    return device_map


def _check_threshold_breach(input_name: str, input_value: float, thresholds: dict) -> str | None:
    """Return breach type string or None."""
    high_key = f"{input_name}_high"
    low_key = f"{input_name}_low"
    if high_key in thresholds and input_value > thresholds[high_key]:
        return f"{input_name}_high"
    if low_key in thresholds and input_value < thresholds[low_key]:
        return f"{input_name}_low"
    return None


def _ingest_reading(msg: dict, device: dict, conn) -> int:
    """Persist a reading message; returns count of rows inserted."""
    inputs = msg.get("inputs")
    if not isinstance(inputs, list) or not inputs:
        logger.warning("Reading missing inputs for device %s @ %s", msg.get("device_id"), msg.get("timestamp"))
        return 0

    device_reading_types = set(device.get("reading_types", []))
    thresholds = device.get("alert_thresholds", {})
    ts = msg["timestamp"]
    device_id = msg["device_id"]
    company = device["company"]
    inserted = 0

    for inp in inputs:
        input_name = inp.get("input_name")
        input_value = inp.get("input_value")
        if input_name is None or input_value is None:
            logger.warning("Malformed input entry in device %s @ %s", device_id, ts)
            continue
        if input_name not in device_reading_types:
            logger.warning("Unknown reading type '%s' for device %s — storing anyway", input_name, device_id)

        breach_type = _check_threshold_breach(input_name, float(input_value), thresholds)
        is_breach = 1 if breach_type else 0

        try:
            conn.execute(
                """INSERT OR IGNORE INTO readings
                   (device_id, company, timestamp, input_name, input_value, is_breach, breach_type)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (device_id, company, ts, input_name, float(input_value), is_breach, breach_type),
            )
            inserted += 1
        except Exception as e:
            logger.warning("Failed to insert reading %s/%s@%s: %s", device_id, input_name, ts, e)

    return inserted


def _ingest_alert(msg: dict, device: dict, conn, now_ms: int) -> bool:
    """Persist an alert message; returns True if newly inserted."""
    required = {"device_id", "timestamp", "alert_type", "severity", "message_type"}
    missing = required - msg.keys()
    if missing:
        logger.warning("Alert missing fields %s: %s", missing, msg)
        return False
    if msg["severity"] not in VALID_SEVERITIES:
        logger.warning("Unknown severity '%s' for alert from %s", msg["severity"], msg["device_id"])

    device_id = msg["device_id"]
    company = device["company"]
    ts = msg["timestamp"]

    try:
        cur = conn.execute(
            """INSERT OR IGNORE INTO alerts
               (device_id, company, alert_type, severity, threshold, reading_value,
                reading_name, triggered_at, status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new')""",
            (
                device_id,
                company,
                msg["alert_type"],
                msg["severity"],
                msg.get("threshold"),
                msg.get("reading_value"),
                msg.get("reading_name"),
                ts,
            ),
        )
        if cur.lastrowid and cur.rowcount > 0:
            alert_id = cur.lastrowid
            conn.execute(
                """INSERT INTO timeline_entries (alert_id, timestamp, action, details)
                   VALUES (?, ?, 'created', ?)""",
                (alert_id, ts, f"Alert triggered: {msg['alert_type']} ({msg['severity']})"),
            )
            return True
    except Exception as e:
        logger.warning("Failed to insert alert %s/%s@%s: %s", device_id, msg.get("alert_type"), ts, e)
    return False


def _ingest_recovery(msg: dict, device: dict, conn) -> None:
    """Mark the matched open alert as context-resolved (we log recovery, not auto-close triage)."""
    required = {"device_id", "timestamp", "alert_type", "message_type"}
    missing = required - msg.keys()
    if missing:
        logger.warning("Recovery missing fields %s: %s", missing, msg)
        return

    device_id = msg["device_id"]
    ts = msg["timestamp"]
    alert_type = msg["alert_type"]

    row = conn.execute(
        """SELECT id FROM alerts
           WHERE device_id = ? AND alert_type = ? AND status NOT IN ('resolved', 'dismissed')
           ORDER BY triggered_at DESC LIMIT 1""",
        (device_id, alert_type),
    ).fetchone()

    if row:
        conn.execute(
            """INSERT INTO timeline_entries (alert_id, timestamp, action, details)
               VALUES (?, ?, 'recovery_received', ?)""",
            (
                row["id"],
                ts,
                f"Device reported recovery for {alert_type}; reading_value={msg.get('reading_value')}",
            ),
        )


def run_ingest():
    """Main entry point — idempotent (uses INSERT OR IGNORE)."""
    if not os.path.exists(DEVICES_PATH) or not os.path.exists(MESSAGES_PATH):
        logger.error("Data files not found in %s", DATA_DIR)
        return

    devices_raw = _load_json(DEVICES_PATH)
    messages_raw = _load_json(MESSAGES_PATH)

    device_map = _ingest_devices(devices_raw)
    logger.info("Ingested %d devices", len(device_map))

    now_ms = int(time.time() * 1000)
    skipped = 0
    readings_inserted = 0
    alerts_inserted = 0

    with get_conn() as conn:
        for msg in messages_raw:
            try:
                if not isinstance(msg, dict):
                    logger.warning("Non-dict message: %s", msg)
                    skipped += 1
                    continue

                device_id = msg.get("device_id")
                msg_type = msg.get("message_type")
                ts = msg.get("timestamp")

                if not device_id or msg_type not in VALID_MSG_TYPES or ts is None:
                    logger.warning("Malformed message (missing required fields): %s", msg)
                    skipped += 1
                    continue

                device = device_map.get(device_id)
                if not device:
                    logger.warning("Unknown device_id '%s' — skipping", device_id)
                    skipped += 1
                    continue

                if msg_type == "reading":
                    n = _ingest_reading(msg, device, conn)
                    readings_inserted += n
                elif msg_type == "alert":
                    if _ingest_alert(msg, device, conn, now_ms):
                        alerts_inserted += 1
                elif msg_type == "recovery":
                    _ingest_recovery(msg, device, conn)

            except Exception as e:
                logger.warning("Unexpected error processing message: %s — %s", msg, e)
                skipped += 1

    logger.info(
        "Ingest complete: %d readings, %d alerts, %d skipped/malformed",
        readings_inserted,
        alerts_inserted,
        skipped,
    )
