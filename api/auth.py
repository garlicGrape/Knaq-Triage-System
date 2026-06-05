from fastapi import HTTPException, Security
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from .database import get_conn

security = HTTPBearer()

SEED_USERS = [
    {
        "id": "usr-001",
        "name": "Alice Johnson",
        "email": "alice@brookfield.com",
        "role": "building_manager",
        "company": "Brookfield Properties",
        "token": "token-alice",
    },
    {
        "id": "usr-002",
        "name": "Bob Smith",
        "email": "bob@brookfield.com",
        "role": "technician",
        "company": "Brookfield Properties",
        "token": "token-bob",
    },
    {
        "id": "usr-003",
        "name": "Carol Davis",
        "email": "carol@hines.com",
        "role": "building_manager",
        "company": "Hines",
        "token": "token-carol",
    },
    {
        "id": "usr-004",
        "name": "David Lee",
        "email": "david@hines.com",
        "role": "technician",
        "company": "Hines",
        "token": "token-david",
    },
    {
        "id": "usr-005",
        "name": "Emma Wilson",
        "email": "emma@mitsui.com",
        "role": "building_manager",
        "company": "Mitsui Fudosan",
        "token": "token-emma",
    },
    {
        "id": "usr-006",
        "name": "Frank Chen",
        "email": "frank@mitsui.com",
        "role": "technician",
        "company": "Mitsui Fudosan",
        "token": "token-frank",
    },
]


def seed_users():
    with get_conn() as conn:
        for user in SEED_USERS:
            conn.execute(
                """INSERT OR IGNORE INTO users (id, name, email, role, company, token)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                (user["id"], user["name"], user["email"], user["role"], user["company"], user["token"]),
            )


def get_current_user(credentials: HTTPAuthorizationCredentials = Security(security)):
    token = credentials.credentials
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE token = ?", (token,)).fetchone()
    if not row:
        raise HTTPException(status_code=401, detail="Invalid or missing bearer token")
    return dict(row)
