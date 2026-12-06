"""SQLite helpers: one connection per request, foreign keys always ON."""
import sqlite3
from pathlib import Path

from flask import current_app, g

SCHEMA_FILE = Path(__file__).resolve().parent.parent / "schema.sql"


def _connect(path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def get_db() -> sqlite3.Connection:
    if "db" not in g:
        g.db = _connect(current_app.config["DATABASE"])
    return g.db


def close_db(_exc=None) -> None:
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db(path: str) -> sqlite3.Connection:
    """Create all tables from schema.sql in a fresh database file."""
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    conn = _connect(path)
    conn.execute("PRAGMA journal_mode = WAL")
    conn.executescript(SCHEMA_FILE.read_text(encoding="utf-8"))
    conn.commit()
    return conn


def init_app(app) -> None:
    app.teardown_appcontext(close_db)
