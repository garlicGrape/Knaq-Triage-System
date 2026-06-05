import json
from datetime import datetime
from typing import Optional

import pytz
from fastapi import APIRouter, Depends, HTTPException, Query

from ..auth import get_current_user
from ..database import get_conn

router = APIRouter(prefix="/devices", tags=["devices"])


def _serialize_device(row) -> dict:
    d = dict(row)
    d["reading_types"] = json.loads(d["reading_types"])
    d["alert_thresholds"] = json.loads(d["alert_thresholds"])
    return d


@router.get("")
def list_devices(current_user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM devices WHERE company = ?", (current_user["company"],)
        ).fetchall()
    return [_serialize_device(r) for r in rows]


@router.get("/{device_id}")
def get_device(device_id: str, current_user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM devices WHERE device_id = ? AND company = ?",
            (device_id, current_user["company"]),
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Device not found")
    return _serialize_device(row)


@router.get("/{device_id}/readings")
def get_device_readings(
    device_id: str,
    start: str = Query(..., description="Start datetime in device local timezone (ISO 8601)"),
    end: str = Query(..., description="End datetime in device local timezone (ISO 8601)"),
    input_name: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user),
):
    with get_conn() as conn:
        device_row = conn.execute(
            "SELECT * FROM devices WHERE device_id = ? AND company = ?",
            (device_id, current_user["company"]),
        ).fetchone()
        if not device_row:
            raise HTTPException(status_code=404, detail="Device not found")

        tz = pytz.timezone(device_row["timezone"])

        try:
            start_local = tz.localize(datetime.fromisoformat(start))
            end_local = tz.localize(datetime.fromisoformat(end))
        except ValueError as e:
            raise HTTPException(status_code=400, detail=f"Invalid datetime format: {e}")

        start_ms = int(start_local.timestamp() * 1000)
        end_ms = int(end_local.timestamp() * 1000)

        query = """SELECT timestamp, input_name, input_value, is_breach, breach_type
                   FROM readings WHERE device_id = ? AND timestamp >= ? AND timestamp <= ?"""
        params: list = [device_id, start_ms, end_ms]
        if input_name:
            query += " AND input_name = ?"
            params.append(input_name)
        query += " ORDER BY timestamp ASC"

        rows = conn.execute(query, params).fetchall()

    results = []
    for r in rows:
        ts_utc = datetime.utcfromtimestamp(r["timestamp"] / 1000).replace(tzinfo=pytz.utc)
        ts_local = ts_utc.astimezone(tz)
        results.append(
            {
                "timestamp": ts_local.isoformat(),
                "input_name": r["input_name"],
                "input_value": r["input_value"],
                "is_breach": bool(r["is_breach"]),
                "breach_type": r["breach_type"],
            }
        )

    return {"device_id": device_id, "timezone": device_row["timezone"], "readings": results}


@router.get("/{device_id}/stats")
def get_device_stats(
    device_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Daily aggregate stats per reading type per local-tz day."""
    with get_conn() as conn:
        device_row = conn.execute(
            "SELECT * FROM devices WHERE device_id = ? AND company = ?",
            (device_id, current_user["company"]),
        ).fetchone()
        if not device_row:
            raise HTTPException(status_code=404, detail="Device not found")

        rows = conn.execute(
            """SELECT timestamp, input_name, input_value FROM readings
               WHERE device_id = ? ORDER BY timestamp ASC""",
            (device_id,),
        ).fetchall()

    tz = pytz.timezone(device_row["timezone"])
    by_day: dict = {}
    for r in rows:
        ts_utc = datetime.utcfromtimestamp(r["timestamp"] / 1000).replace(tzinfo=pytz.utc)
        ts_local = ts_utc.astimezone(tz)
        day_key = ts_local.date().isoformat()
        input_name = r["input_name"]
        val = r["input_value"]
        key = (day_key, input_name)
        if key not in by_day:
            by_day[key] = {"values": []}
        by_day[key]["values"].append(val)

    stats = []
    for (day, name), data in sorted(by_day.items()):
        vals = data["values"]
        stats.append(
            {
                "date": day,
                "input_name": name,
                "min": min(vals),
                "max": max(vals),
                "avg": round(sum(vals) / len(vals), 2),
                "count": len(vals),
            }
        )
    return {"device_id": device_id, "timezone": device_row["timezone"], "stats": stats}
