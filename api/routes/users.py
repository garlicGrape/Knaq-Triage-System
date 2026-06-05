from fastapi import APIRouter, Depends
from ..auth import get_current_user
from ..database import get_conn

router = APIRouter(prefix="/users", tags=["users"])


@router.get("")
def list_users(current_user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT id, name, email, role, company FROM users WHERE company = ?",
            (current_user["company"],),
        ).fetchall()
    return [dict(r) for r in rows]
