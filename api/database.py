import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "knaq.db")


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db():
    with get_conn() as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS devices (
                device_id TEXT PRIMARY KEY,
                type TEXT NOT NULL,
                company TEXT NOT NULL,
                name TEXT NOT NULL,
                location TEXT NOT NULL,
                timezone TEXT NOT NULL,
                floor_count INTEGER,
                installed_date TEXT,
                reading_types TEXT NOT NULL,
                alert_thresholds TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                role TEXT NOT NULL,
                company TEXT NOT NULL,
                token TEXT NOT NULL UNIQUE
            );

            CREATE TABLE IF NOT EXISTS readings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                device_id TEXT NOT NULL,
                company TEXT NOT NULL,
                timestamp INTEGER NOT NULL,
                input_name TEXT NOT NULL,
                input_value REAL NOT NULL,
                is_breach INTEGER NOT NULL DEFAULT 0,
                breach_type TEXT,
                UNIQUE(device_id, timestamp, input_name)
            );

            CREATE TABLE IF NOT EXISTS alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                device_id TEXT NOT NULL,
                company TEXT NOT NULL,
                alert_type TEXT NOT NULL,
                severity TEXT NOT NULL,
                threshold REAL,
                reading_value REAL,
                reading_name TEXT,
                triggered_at INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'new',
                assigned_to TEXT,
                acknowledged_at INTEGER,
                resolved_at INTEGER,
                resolution_type TEXT,
                resolution_root_cause TEXT,
                resolution_action_taken TEXT,
                resolution_preventive_measures TEXT,
                resolution_time_spent_minutes INTEGER,
                UNIQUE(device_id, triggered_at, alert_type)
            );

            CREATE TABLE IF NOT EXISTS timeline_entries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                alert_id INTEGER NOT NULL,
                timestamp INTEGER NOT NULL,
                action TEXT NOT NULL,
                user_id TEXT,
                user_name TEXT,
                details TEXT,
                note TEXT,
                FOREIGN KEY (alert_id) REFERENCES alerts(id)
            );

            CREATE INDEX IF NOT EXISTS idx_readings_device_ts ON readings(device_id, timestamp);
            CREATE INDEX IF NOT EXISTS idx_alerts_company ON alerts(company);
            CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status);
            CREATE INDEX IF NOT EXISTS idx_alerts_device ON alerts(device_id);
            CREATE INDEX IF NOT EXISTS idx_timeline_alert ON timeline_entries(alert_id);
        """)
