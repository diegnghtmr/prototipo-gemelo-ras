"""Integration tests against a real PostgreSQL (TimescaleDB when available).

Run with: DATABASE_URL=postgresql://user:pass@localhost:5432/db uv run pytest -m integration
Skipped when DATABASE_URL is unset. The test writes only rows of its own station
(TestIntegracion) and removes them before and after, so a running stack keeps its data.
"""

import os
from datetime import UTC, datetime, timedelta

import pytest

pytestmark = [
    pytest.mark.integration,
    pytest.mark.skipif(not os.environ.get("DATABASE_URL"), reason="DATABASE_URL is not set"),
]

NOW = datetime(2026, 12, 7, 15, 0, tzinfo=UTC)
TOPIC = "ES/TestIntegracion/1/MED/LECTURA"


@pytest.fixture
def repo():
    from gemelo.adapters.postgres import PostgresRepository, open_pool
    from gemelo.migrate import migrate

    url = os.environ["DATABASE_URL"]
    migrate(url)
    migrate(url)  # idempotent
    pool = open_pool(url, max_size=2)
    _remove_test_rows(pool)
    yield PostgresRepository(pool)
    _remove_test_rows(pool)
    pool.close()


def _remove_test_rows(pool) -> None:
    with pool.connection() as conn:
        conn.execute(
            "DELETE FROM reading WHERE source = 'prueba' AND station_key LIKE '%TestIntegracion%'"
        )
        conn.execute("DELETE FROM station WHERE key LIKE '%TestIntegracion%'")
        conn.execute("DELETE FROM raw_message WHERE source = 'prueba' AND topic = %s", (TOPIC,))


def _msg(stamp: str, oxd: float) -> str:
    return (
        '{"unidad_productiva":1,"estanque_id":1,"t_medida":"%s",'
        '"valores":{"oxd":%s,"nueva_var":2}}' % (stamp, oxd)
    )


def test_roundtrip_dedup_series_and_quarantine(repo):
    from gemelo.domain.buckets import parse_bucket
    from gemelo.ingest.service import process_message

    process_message(repo, TOPIC, _msg("2026-12-07T09:00:00-05:00", 6.0), "prueba", NOW)
    process_message(repo, TOPIC, _msg("2026-12-07T09:30:00-05:00", 8.0), "prueba", NOW)
    process_message(repo, TOPIC, _msg("2026-12-07T09:30:00-05:00", 8.0), "prueba", NOW)  # repeat
    process_message(repo, TOPIC, "garbage", "prueba", NOW)

    station = next(s for s in repo.list_stations("prueba") if "TestIntegracion" in s.key)
    assert station.configured is False
    raw = repo.series("prueba", station.key, "oxd", None, None, None)
    assert [v for _, v in raw] == [6.0, 8.0]
    hourly = repo.series("prueba", station.key, "oxd", None, None, parse_bucket("1h"))
    assert [v for _, v in hourly] == [7.0]
    latest = {r.variable: r for r in repo.latest_readings("prueba", station.key)}
    assert latest["oxd"].value == 8.0 and latest["nueva_var"].unit is None
    assert any(not v.known and v.key == "nueva_var" for v in repo.list_variables())
    assert repo.list_messages("prueba", "quarantine", 5)[0].payload == "garbage"
    original = repo.get_message(latest["oxd"].raw_message_id)
    assert original is not None and '"oxd": 8.0' in original.payload.replace(":8.0", ": 8.0")
    assert repo.get_message(-1) is None
    summary = repo.ingest_summary("prueba")
    assert summary.quarantined_messages >= 1 and summary.valid_messages >= 2
    assert summary.readings >= 3 and summary.stations >= 1
    assert summary.first_received_at <= summary.last_received_at
    cursor = repo.max_raw_id() - 1
    assert repo.readings_after(cursor - 5, 100) is not None
    repo.set_source_status("prueba", True, datetime.now(UTC) - timedelta(seconds=1))
    assert repo.source_statuses()["prueba"].connected is True
    assert repo.ping() is True
