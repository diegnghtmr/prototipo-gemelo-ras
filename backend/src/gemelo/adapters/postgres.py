"""PostgreSQL / TimescaleDB repository (psycopg 3, sync pool)."""

from __future__ import annotations

from datetime import datetime, timedelta

from psycopg_pool import ConnectionPool

from gemelo.domain.models import ParseResult, Reading, Station
from gemelo.ports.repository import IngestSummary, SourceStatus, StoredMessage, VariableInfo

_SERIES_LIMIT = 50_000

_READING_COLS = "time, received_at, source, station_key, variable, value, unit, raw_message_id"


def open_pool(database_url: str, max_size: int = 8) -> ConnectionPool:
    pool = ConnectionPool(database_url, min_size=1, max_size=max_size, open=False)
    pool.open(wait=True, timeout=30)
    return pool


def _reading(row: tuple) -> Reading:
    return Reading(*row)


def _station(row: tuple) -> Station:
    return Station(*row)


class PostgresRepository:
    def __init__(self, pool: ConnectionPool) -> None:
        self._pool = pool

    def save(self, result: ParseResult) -> int:
        raw = result.raw
        with self._pool.connection() as conn:  # one transaction per message
            row = conn.execute(
                "INSERT INTO raw_message (received_at, source, topic, payload, status, error) "
                "VALUES (%s, %s, %s, %s, %s, %s) RETURNING id",
                (raw.received_at, raw.source, raw.topic, raw.payload, raw.status, raw.error),
            ).fetchone()
            assert row is not None
            raw_id = int(row[0])
            station = result.station
            if station is not None:
                conn.execute(
                    "INSERT INTO station (key, source, productive_unit, pond, topic, first_seen, "
                    "last_seen, configured) VALUES (%s, %s, %s, %s, %s, %s, %s, false) "
                    "ON CONFLICT (key) DO UPDATE SET "
                    "last_seen = GREATEST(station.last_seen, EXCLUDED.last_seen), "
                    "first_seen = LEAST(station.first_seen, EXCLUDED.first_seen)",
                    (
                        station.key,
                        station.source,
                        station.productive_unit,
                        station.pond,
                        station.topic,
                        station.first_seen,
                        station.last_seen,
                    ),
                )
            if result.readings:
                with conn.cursor() as cur:
                    cur.executemany(
                        "INSERT INTO reading (time, received_at, source, station_key, variable, "
                        "value, unit, raw_message_id) VALUES (%s, %s, %s, %s, %s, %s, %s, %s) "
                        "ON CONFLICT (source, station_key, variable, time) DO NOTHING",
                        [
                            (
                                r.time,
                                r.received_at,
                                r.source,
                                r.station_key,
                                r.variable,
                                r.value,
                                r.unit,
                                raw_id,
                            )
                            for r in result.readings
                        ],
                    )
            return raw_id

    def existing_payloads(self, source: str, topic: str) -> set[str]:
        with self._pool.connection() as conn:
            rows = conn.execute(
                "SELECT payload FROM raw_message WHERE source = %s AND topic = %s", (source, topic)
            ).fetchall()
        return {r[0] for r in rows}

    def list_variables(self) -> list[VariableInfo]:
        with self._pool.connection() as conn:
            known = conn.execute("SELECT key, name, unit FROM variable ORDER BY key").fetchall()
            extra = conn.execute(
                "SELECT DISTINCT variable FROM reading "
                "WHERE variable NOT IN (SELECT key FROM variable) ORDER BY variable"
            ).fetchall()
        return [VariableInfo(k, n, u, True) for k, n, u in known] + [
            VariableInfo(r[0], r[0], None, False) for r in extra
        ]

    def list_stations(self, source: str | None) -> list[Station]:
        with self._pool.connection() as conn:
            rows = conn.execute(
                "SELECT key, source, productive_unit, pond, topic, first_seen, last_seen, "
                "configured FROM station WHERE (%(s)s::text IS NULL OR source = %(s)s) "
                "ORDER BY key",
                {"s": source},
            ).fetchall()
        return [_station(r) for r in rows]

    def latest_readings(self, source: str | None, station: str | None) -> list[Reading]:
        with self._pool.connection() as conn:
            rows = conn.execute(
                f"SELECT DISTINCT ON (station_key, variable) {_READING_COLS} FROM reading "
                "WHERE (%(s)s::text IS NULL OR source = %(s)s) "
                "AND (%(st)s::text IS NULL OR station_key = %(st)s) "
                "ORDER BY station_key, variable, time DESC",
                {"s": source, "st": station},
            ).fetchall()
        return [_reading(r) for r in rows]

    def series(
        self,
        source: str | None,
        station: str,
        variable: str,
        start: datetime | None,
        end: datetime | None,
        bucket: timedelta | None,
    ) -> list[tuple[datetime, float]]:
        params = {
            "s": source,
            "st": station,
            "v": variable,
            "a": start,
            "b": end,
            "lim": _SERIES_LIMIT,
        }
        where = (
            "WHERE station_key = %(st)s AND variable = %(v)s "
            "AND (%(s)s::text IS NULL OR source = %(s)s) "
            "AND (%(a)s::timestamptz IS NULL OR time >= %(a)s) "
            "AND (%(b)s::timestamptz IS NULL OR time <= %(b)s) "
        )
        if bucket is None:
            sql = f"SELECT time, value FROM reading {where} ORDER BY time LIMIT %(lim)s"
        else:
            params["bk"] = bucket
            sql = (
                "SELECT date_bin(%(bk)s::interval, time, TIMESTAMPTZ '2000-01-01 00:00:00+00') "
                f"AS slot, avg(value) FROM reading {where} GROUP BY slot ORDER BY slot "
                "LIMIT %(lim)s"
            )
        with self._pool.connection() as conn:
            rows = conn.execute(sql, params).fetchall()
        return [(r[0], float(r[1])) for r in rows]

    def list_messages(
        self, source: str | None, status: str | None, limit: int
    ) -> list[StoredMessage]:
        with self._pool.connection() as conn:
            rows = conn.execute(
                "SELECT id, received_at, source, topic, payload, status, error FROM raw_message "
                "WHERE (%(s)s::text IS NULL OR source = %(s)s) "
                "AND (%(t)s::text IS NULL OR status = %(t)s) ORDER BY id DESC LIMIT %(n)s",
                {"s": source, "t": status, "n": limit},
            ).fetchall()
        return [StoredMessage(*r) for r in rows]

    def get_message(self, message_id: int) -> StoredMessage | None:
        with self._pool.connection() as conn:
            row = conn.execute(
                "SELECT id, received_at, source, topic, payload, status, error FROM raw_message "
                "WHERE id = %s",
                (message_id,),
            ).fetchone()
        return StoredMessage(*row) if row else None

    def ingest_summary(self, source: str) -> IngestSummary:
        with self._pool.connection() as conn:
            msg = conn.execute(
                "SELECT count(*) FILTER (WHERE status = 'valid'), "
                "count(*) FILTER (WHERE status = 'quarantine'), min(received_at), max(received_at) "
                "FROM raw_message WHERE source = %s",
                (source,),
            ).fetchone()
            readings = conn.execute(
                "SELECT count(*) FROM reading WHERE source = %s", (source,)
            ).fetchone()
            stations = conn.execute(
                "SELECT count(*) FROM station WHERE source = %s", (source,)
            ).fetchone()
        valid, quarantined, first, last = msg if msg else (0, 0, None, None)
        return IngestSummary(
            valid_messages=int(valid),
            quarantined_messages=int(quarantined),
            readings=int(readings[0]) if readings else 0,
            stations=int(stations[0]) if stations else 0,
            first_received_at=first,
            last_received_at=last,
        )

    def max_raw_id(self) -> int:
        with self._pool.connection() as conn:
            row = conn.execute("SELECT COALESCE(max(id), 0) FROM raw_message").fetchone()
        return int(row[0]) if row else 0

    def readings_after(self, raw_id: int, limit: int) -> list[Reading]:
        with self._pool.connection() as conn:
            rows = conn.execute(
                f"SELECT {_READING_COLS} FROM reading WHERE raw_message_id > %s "
                "ORDER BY raw_message_id, variable LIMIT %s",
                (raw_id, limit),
            ).fetchall()
        return [_reading(r) for r in rows]

    def set_source_status(self, source: str, connected: bool, at: datetime) -> None:
        with self._pool.connection() as conn:
            conn.execute(
                "INSERT INTO ingest_status (source, connected, updated_at) VALUES (%s, %s, %s) "
                "ON CONFLICT (source) DO UPDATE SET connected = EXCLUDED.connected, "
                "updated_at = EXCLUDED.updated_at",
                (source, connected, at),
            )

    def source_statuses(self) -> dict[str, SourceStatus]:
        with self._pool.connection() as conn:
            rows = conn.execute(
                "SELECT source, connected, updated_at FROM ingest_status"
            ).fetchall()
        return {r[0]: SourceStatus(r[1], r[2]) for r in rows}

    def last_message_at(self) -> dict[str, datetime]:
        with self._pool.connection() as conn:
            rows = conn.execute(
                "SELECT source, max(received_at) FROM raw_message GROUP BY source"
            ).fetchall()
        return {r[0]: r[1] for r in rows}

    def ping(self) -> bool:
        try:
            with self._pool.connection() as conn:
                conn.execute("SELECT 1")
            return True
        except Exception:
            return False
