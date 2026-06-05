import time
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from ..auth import get_current_user
from ..database import get_conn

router = APIRouter(prefix="/alerts", tags=["alerts"])

TERMINAL_STATUSES = {"resolved", "dismissed"}
VALID_RESOLUTION_TYPES = {"fixed", "false_alarm", "known_issue", "deferred", "cannot_reproduce"}


# ── Pydantic request bodies ────────────────────────────────────────────────────

class AssignBody(BaseModel):
    assignee_id: str
    note: Optional[str] = None


class ResolveBody(BaseModel):
    resolution_type: str
    root_cause: str
    action_taken: str
    preventive_measures: Optional[str] = None
    time_spent_minutes: Optional[int] = None


class NoteBody(BaseModel):
    note: str


class DismissBody(BaseModel):
    note: Optional[str] = None


class BulkIdsBody(BaseModel):
    alert_ids: list[int]
    note: Optional[str] = None


class BulkAssignBody(BaseModel):
    alert_ids: list[int]
    assignee_id: str
    note: Optional[str] = None


# ── Helpers ────────────────────────────────────────────────────────────────────

def _now_ms() -> int:
    return int(time.time() * 1000)


def _get_alert(alert_id: int, company: str, conn) -> dict:
    row = conn.execute(
        "SELECT * FROM alerts WHERE id = ? AND company = ?", (alert_id, company)
    ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Alert not found")
    return dict(row)


def _get_timeline(alert_id: int, conn) -> list[dict]:
    rows = conn.execute(
        "SELECT * FROM timeline_entries WHERE alert_id = ? ORDER BY timestamp ASC", (alert_id,)
    ).fetchall()
    return [dict(r) for r in rows]


def _get_user(user_id: str, company: str, conn) -> dict:
    row = conn.execute(
        "SELECT * FROM users WHERE id = ? AND company = ?", (user_id, company)
    ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail=f"User {user_id} not found in your company")
    return dict(row)


def _enrich_alert(alert: dict, conn) -> dict:
    timeline = _get_timeline(alert["id"], conn)
    assignee = None
    if alert.get("assigned_to"):
        row = conn.execute(
            "SELECT id, name, email, role FROM users WHERE id = ?", (alert["assigned_to"],)
        ).fetchone()
        if row:
            assignee = dict(row)
    device_row = conn.execute(
        "SELECT name, location, type FROM devices WHERE device_id = ?", (alert["device_id"],)
    ).fetchone()
    device_info = dict(device_row) if device_row else {}
    return {**alert, "timeline": timeline, "assignee": assignee, "device": device_info}


def _require_not_terminal(alert: dict):
    if alert["status"] in TERMINAL_STATUSES:
        raise HTTPException(
            status_code=409,
            detail=f"Alert is already in a terminal state ({alert['status']}). Use reopen to re-activate.",
        )


# ── List / detail ──────────────────────────────────────────────────────────────

@router.get("")
def list_alerts(
    severity: Optional[str] = Query(None),
    status: Optional[list[str]] = Query(None),
    device_id: Optional[str] = Query(None),
    assigned_to: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    from_ts: Optional[int] = Query(None, alias="from"),
    to_ts: Optional[int] = Query(None, alias="to"),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    current_user: dict = Depends(get_current_user),
):
    conditions = ["a.company = ?"]
    params: list = [current_user["company"]]

    if severity:
        conditions.append("a.severity = ?")
        params.append(severity)
    if status:
        placeholders = ",".join("?" * len(status))
        conditions.append(f"a.status IN ({placeholders})")
        params.extend(status)
    if device_id:
        conditions.append("a.device_id = ?")
        params.append(device_id)
    if assigned_to:
        conditions.append("a.assigned_to = ?")
        params.append(assigned_to)
    if from_ts is not None:
        conditions.append("a.triggered_at >= ?")
        params.append(from_ts)
    if to_ts is not None:
        conditions.append("a.triggered_at <= ?")
        params.append(to_ts)
    if q:
        conditions.append("(a.alert_type LIKE ? OR a.device_id LIKE ? OR d.name LIKE ?)")
        like = f"%{q}%"
        params.extend([like, like, like])

    where = " AND ".join(conditions)
    offset = (page - 1) * page_size

    with get_conn() as conn:
        total_row = conn.execute(
            f"""SELECT COUNT(*) FROM alerts a
                LEFT JOIN devices d ON a.device_id = d.device_id
                WHERE {where}""",
            params,
        ).fetchone()
        total = total_row[0]

        rows = conn.execute(
            f"""SELECT a.*, d.name as device_name, d.location as device_location, d.type as device_type,
                       u.name as assignee_name, u.role as assignee_role
                FROM alerts a
                LEFT JOIN devices d ON a.device_id = d.device_id
                LEFT JOIN users u ON a.assigned_to = u.id
                WHERE {where}
                ORDER BY
                  CASE a.severity WHEN 'critical' THEN 1 WHEN 'warning' THEN 2 ELSE 3 END,
                  a.triggered_at DESC
                LIMIT ? OFFSET ?""",
            params + [page_size, offset],
        ).fetchall()

        # Status summary counts
        summary_rows = conn.execute(
            "SELECT status, COUNT(*) as cnt FROM alerts WHERE company = ? GROUP BY status",
            (current_user["company"],),
        ).fetchall()
        summary = {r["status"]: r["cnt"] for r in summary_rows}

    alerts = []
    for r in rows:
        d = dict(r)
        assignee = None
        if d.get("assigned_to"):
            assignee = {
                "id": d["assigned_to"],
                "name": d.pop("assignee_name", None),
                "role": d.pop("assignee_role", None),
            }
        else:
            d.pop("assignee_name", None)
            d.pop("assignee_role", None)

        device_info = {
            "name": d.pop("device_name", None),
            "location": d.pop("device_location", None),
            "type": d.pop("device_type", None),
        }
        alerts.append({**d, "assignee": assignee, "device": device_info})

    return {
        "alerts": alerts,
        "total": total,
        "page": page,
        "page_size": page_size,
        "summary": {
            "new": summary.get("new", 0),
            "acknowledged": summary.get("acknowledged", 0),
            "resolved": summary.get("resolved", 0),
            "dismissed": summary.get("dismissed", 0),
        },
    }


@router.get("/stats")
def get_alert_stats(current_user: dict = Depends(get_current_user)):
    """Analytics stats endpoint."""
    with get_conn() as conn:
        severity_rows = conn.execute(
            "SELECT severity, status, COUNT(*) as cnt FROM alerts WHERE company = ? GROUP BY severity, status",
            (current_user["company"],),
        ).fetchall()

        resolve_rows = conn.execute(
            """SELECT triggered_at, resolved_at, severity FROM alerts
               WHERE company = ? AND status = 'resolved' AND resolved_at IS NOT NULL""",
            (current_user["company"],),
        ).fetchall()

    by_severity: dict = {}
    for r in severity_rows:
        sev = r["severity"]
        if sev not in by_severity:
            by_severity[sev] = {}
        by_severity[sev][r["status"]] = r["cnt"]

    mttr_by_severity: dict = {}
    for r in resolve_rows:
        sev = r["severity"]
        diff_min = (r["resolved_at"] - r["triggered_at"]) / 60000
        if sev not in mttr_by_severity:
            mttr_by_severity[sev] = []
        mttr_by_severity[sev].append(diff_min)

    mttr = {
        sev: round(sum(vals) / len(vals), 1)
        for sev, vals in mttr_by_severity.items()
        if vals
    }

    return {
        "by_severity": by_severity,
        "mttr_minutes": mttr,
        "total_resolved": len(resolve_rows),
    }


@router.get("/{alert_id}")
def get_alert(alert_id: int, current_user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        alert = _get_alert(alert_id, current_user["company"], conn)
        return _enrich_alert(alert, conn)


# ── Mutations ──────────────────────────────────────────────────────────────────

@router.post("/{alert_id}/acknowledge")
def acknowledge_alert(alert_id: int, current_user: dict = Depends(get_current_user)):
    now = _now_ms()
    with get_conn() as conn:
        alert = _get_alert(alert_id, current_user["company"], conn)
        if alert["status"] != "new":
            raise HTTPException(
                status_code=409,
                detail=f"Cannot acknowledge: alert is '{alert['status']}' (must be 'new')",
            )
        conn.execute(
            "UPDATE alerts SET status='acknowledged', acknowledged_at=? WHERE id=?",
            (now, alert_id),
        )
        conn.execute(
            """INSERT INTO timeline_entries (alert_id, timestamp, action, user_id, user_name, details)
               VALUES (?, ?, 'acknowledged', ?, ?, ?)""",
            (alert_id, now, current_user["id"], current_user["name"], "Alert acknowledged"),
        )
        updated = _get_alert(alert_id, current_user["company"], conn)
        return _enrich_alert(updated, conn)


@router.post("/{alert_id}/assign")
def assign_alert(alert_id: int, body: AssignBody, current_user: dict = Depends(get_current_user)):
    now = _now_ms()
    with get_conn() as conn:
        alert = _get_alert(alert_id, current_user["company"], conn)
        _require_not_terminal(alert)
        assignee = _get_user(body.assignee_id, current_user["company"], conn)
        conn.execute(
            "UPDATE alerts SET assigned_to=? WHERE id=?",
            (body.assignee_id, alert_id),
        )
        detail = f"Assigned to {assignee['name']}"
        if body.note:
            detail += f" — {body.note}"
        conn.execute(
            """INSERT INTO timeline_entries (alert_id, timestamp, action, user_id, user_name, details, note)
               VALUES (?, ?, 'assigned', ?, ?, ?, ?)""",
            (alert_id, now, current_user["id"], current_user["name"], detail, body.note),
        )
        updated = _get_alert(alert_id, current_user["company"], conn)
        return _enrich_alert(updated, conn)


@router.post("/{alert_id}/resolve")
def resolve_alert(alert_id: int, body: ResolveBody, current_user: dict = Depends(get_current_user)):
    if body.resolution_type not in VALID_RESOLUTION_TYPES:
        raise HTTPException(
            status_code=422,
            detail=f"resolution_type must be one of {sorted(VALID_RESOLUTION_TYPES)}",
        )
    now = _now_ms()
    with get_conn() as conn:
        alert = _get_alert(alert_id, current_user["company"], conn)
        if alert["status"] != "acknowledged":
            raise HTTPException(
                status_code=409,
                detail=f"Cannot resolve: alert must be 'acknowledged' (currently '{alert['status']}')",
            )
        conn.execute(
            """UPDATE alerts SET
               status='resolved', resolved_at=?,
               resolution_type=?, resolution_root_cause=?,
               resolution_action_taken=?, resolution_preventive_measures=?,
               resolution_time_spent_minutes=?
               WHERE id=?""",
            (
                now,
                body.resolution_type,
                body.root_cause,
                body.action_taken,
                body.preventive_measures,
                body.time_spent_minutes,
                alert_id,
            ),
        )
        conn.execute(
            """INSERT INTO timeline_entries (alert_id, timestamp, action, user_id, user_name, details)
               VALUES (?, ?, 'resolved', ?, ?, ?)""",
            (
                alert_id,
                now,
                current_user["id"],
                current_user["name"],
                f"Resolved as {body.resolution_type}: {body.action_taken[:120]}",
            ),
        )
        updated = _get_alert(alert_id, current_user["company"], conn)
        return _enrich_alert(updated, conn)


@router.post("/{alert_id}/notes")
def add_note(alert_id: int, body: NoteBody, current_user: dict = Depends(get_current_user)):
    now = _now_ms()
    with get_conn() as conn:
        alert = _get_alert(alert_id, current_user["company"], conn)
        conn.execute(
            """INSERT INTO timeline_entries (alert_id, timestamp, action, user_id, user_name, note)
               VALUES (?, ?, 'note', ?, ?, ?)""",
            (alert_id, now, current_user["id"], current_user["name"], body.note),
        )
        updated = _get_alert(alert_id, current_user["company"], conn)
        return _enrich_alert(updated, conn)


@router.post("/{alert_id}/dismiss")
def dismiss_alert(alert_id: int, body: DismissBody = DismissBody(), current_user: dict = Depends(get_current_user)):
    now = _now_ms()
    with get_conn() as conn:
        alert = _get_alert(alert_id, current_user["company"], conn)
        if alert["status"] in TERMINAL_STATUSES:
            raise HTTPException(
                status_code=409,
                detail=f"Cannot dismiss: alert is already '{alert['status']}'",
            )
        conn.execute(
            "UPDATE alerts SET status='dismissed' WHERE id=?", (alert_id,)
        )
        conn.execute(
            """INSERT INTO timeline_entries (alert_id, timestamp, action, user_id, user_name, note)
               VALUES (?, ?, 'dismissed', ?, ?, ?)""",
            (alert_id, now, current_user["id"], current_user["name"], body.note),
        )
        updated = _get_alert(alert_id, current_user["company"], conn)
        return _enrich_alert(updated, conn)


@router.post("/{alert_id}/reopen")
def reopen_alert(alert_id: int, current_user: dict = Depends(get_current_user)):
    now = _now_ms()
    with get_conn() as conn:
        alert = _get_alert(alert_id, current_user["company"], conn)
        if alert["status"] not in TERMINAL_STATUSES:
            raise HTTPException(
                status_code=409,
                detail=f"Cannot reopen: alert is '{alert['status']}' (must be resolved or dismissed)",
            )
        conn.execute(
            "UPDATE alerts SET status='acknowledged', resolved_at=NULL WHERE id=?", (alert_id,)
        )
        conn.execute(
            """INSERT INTO timeline_entries (alert_id, timestamp, action, user_id, user_name, details)
               VALUES (?, ?, 'reopened', ?, ?, ?)""",
            (alert_id, now, current_user["id"], current_user["name"], "Alert reopened"),
        )
        updated = _get_alert(alert_id, current_user["company"], conn)
        return _enrich_alert(updated, conn)


# ── Bulk actions ───────────────────────────────────────────────────────────────

@router.post("/bulk/acknowledge")
def bulk_acknowledge(body: BulkIdsBody, current_user: dict = Depends(get_current_user)):
    now = _now_ms()
    results = []
    with get_conn() as conn:
        for aid in body.alert_ids:
            try:
                alert = _get_alert(aid, current_user["company"], conn)
                if alert["status"] != "new":
                    results.append({"id": aid, "status": "skipped", "reason": f"status is '{alert['status']}'"})
                    continue
                conn.execute(
                    "UPDATE alerts SET status='acknowledged', acknowledged_at=? WHERE id=?", (now, aid)
                )
                conn.execute(
                    """INSERT INTO timeline_entries (alert_id, timestamp, action, user_id, user_name, details)
                       VALUES (?, ?, 'acknowledged', ?, ?, 'Bulk acknowledged')""",
                    (aid, now, current_user["id"], current_user["name"]),
                )
                results.append({"id": aid, "status": "acknowledged"})
            except HTTPException as e:
                results.append({"id": aid, "status": "error", "reason": e.detail})
    return {"results": results}


@router.post("/bulk/assign")
def bulk_assign(body: BulkAssignBody, current_user: dict = Depends(get_current_user)):
    now = _now_ms()
    results = []
    with get_conn() as conn:
        assignee = _get_user(body.assignee_id, current_user["company"], conn)
        for aid in body.alert_ids:
            try:
                alert = _get_alert(aid, current_user["company"], conn)
                if alert["status"] in TERMINAL_STATUSES:
                    results.append({"id": aid, "status": "skipped", "reason": f"status is '{alert['status']}'"})
                    continue
                conn.execute("UPDATE alerts SET assigned_to=? WHERE id=?", (body.assignee_id, aid))
                conn.execute(
                    """INSERT INTO timeline_entries (alert_id, timestamp, action, user_id, user_name, details, note)
                       VALUES (?, ?, 'assigned', ?, ?, ?, ?)""",
                    (aid, now, current_user["id"], current_user["name"], f"Bulk assigned to {assignee['name']}", body.note),
                )
                results.append({"id": aid, "status": "assigned"})
            except HTTPException as e:
                results.append({"id": aid, "status": "error", "reason": e.detail})
    return {"results": results}
