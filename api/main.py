import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .auth import seed_users
from .database import init_db
from .ingest import run_ingest
from .routes import alerts, devices, users

logging.basicConfig(level=logging.INFO)

app = FastAPI(title="Knaq Alert Triage API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(alerts.router)
app.include_router(devices.router)
app.include_router(users.router)


@app.on_event("startup")
def startup():
    init_db()
    seed_users()
    run_ingest()


@app.get("/health")
def health():
    return {"status": "ok"}
