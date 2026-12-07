"""Tiny SQL migration runner: applies ``migrations/*.sql`` once, in name order."""

from __future__ import annotations

import os
from pathlib import Path

import psycopg

DEFAULT_DIR = Path(__file__).resolve().parents[2] / "migrations"
_LOCK_KEY = 7_262_024  # advisory lock so API and ingest can start together


def migrate(database_url: str, directory: Path | None = None) -> list[str]:
    """Apply pending migrations; return the names applied now."""
    folder = directory or Path(os.environ.get("MIGRATIONS_DIR", DEFAULT_DIR))
    applied_now: list[str] = []
    with psycopg.connect(database_url, autocommit=True) as conn:
        conn.execute("SELECT pg_advisory_lock(%s)", (_LOCK_KEY,))
        try:
            conn.execute(
                "CREATE TABLE IF NOT EXISTS schema_migration "
                "(name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"
            )
            done = {row[0] for row in conn.execute("SELECT name FROM schema_migration")}
            for path in sorted(folder.glob("*.sql")):
                if path.name in done:
                    continue
                with conn.transaction():
                    conn.execute(path.read_text(encoding="utf-8"))
                    conn.execute("INSERT INTO schema_migration (name) VALUES (%s)", (path.name,))
                applied_now.append(path.name)
        finally:
            conn.execute("SELECT pg_advisory_unlock(%s)", (_LOCK_KEY,))
    return applied_now
