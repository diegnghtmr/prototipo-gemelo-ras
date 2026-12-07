from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from gemelo.adapters.memory import MemoryRepository
from gemelo.api.main import create_app
from gemelo.ingest.service import process_message
from gemelo.settings import Settings

NOW = datetime.now(UTC)
TOPIC = "ES/Monteria/1/MED/LECTURA"


def _payload(stamp: str, oxd: float, extra: str = "") -> str:
    return '{"unidad_productiva":1,"estanque_id":1,"t_medida":"%s","valores":{"oxd":%s%s}}' % (
        stamp,
        oxd,
        extra,
    )


@pytest.fixture
def repo():
    r = MemoryRepository()
    process_message(r, TOPIC, _payload("2026-12-07T09:00:00-05:00", 6.0), "prueba", NOW)
    process_message(
        r, TOPIC, _payload("2026-12-07T10:00:00-05:00", 8.0, ',"x_nueva":1'), "prueba", NOW
    )
    process_message(r, TOPIC, _payload("2026-12-07T10:00:00-05:00", 5.0), "broker", NOW)
    process_message(r, TOPIC, "{roto", "broker", NOW)
    return r


@pytest.fixture
def client(repo):
    settings = Settings(ws_poll_seconds=0.02, heartbeat_seconds=30)
    with TestClient(create_app(repo, settings)) as c:
        yield c


def test_health_reports_db_and_both_sources(client, repo):
    repo.set_source_status("broker", True, datetime.now(UTC))

    body = client.get("/api/health").json()

    assert body["status"] == "ok" and body["db"] is True
    assert body["sources"]["broker"]["connected"] is True
    assert body["sources"]["broker"]["last_message_at"].endswith("Z")
    assert body["sources"]["prueba"]["connected"] is False
    assert body["sources"]["prueba"]["last_message_at"] is not None


def test_stale_heartbeat_is_not_connected(client, repo):
    repo.set_source_status("broker", True, datetime.now(UTC) - timedelta(hours=1))

    assert client.get("/api/health").json()["sources"]["broker"]["connected"] is False


def test_variables_flag_unknown_ones(client):
    by_key = {v["key"]: v for v in client.get("/api/variables").json()}

    assert by_key["oxd"] == {
        "key": "oxd",
        "name": "Oxígeno disuelto",
        "unit": "mg/L",
        "known": True,
    }
    assert by_key["x_nueva"]["known"] is False and by_key["x_nueva"]["unit"] is None


def test_stations_are_filtered_by_source_and_unconfigured(client):
    stations = client.get("/api/stations", params={"source": "prueba"}).json()

    assert [s["source"] for s in stations] == ["prueba"]
    assert stations[0]["configured"] is False
    assert stations[0]["first_seen"].endswith("Z")
    assert set(stations[0]) >= {"key", "productive_unit", "pond", "topic", "last_seen"}


def test_unknown_source_is_rejected(client):
    assert client.get("/api/stations", params={"source": "otra"}).status_code == 422


def test_latest_readings_never_mix_sources(client):
    rows = client.get("/api/readings/latest", params={"source": "prueba"}).json()

    oxd = next(r for r in rows if r["variable"] == "oxd")
    assert oxd["value"] == 8.0 and oxd["time"] == "2026-12-07T15:00:00Z"


def test_series_with_range_and_bucket(client):
    station = client.get("/api/stations", params={"source": "prueba"}).json()[0]["key"]

    full = client.get(
        "/api/readings", params={"source": "prueba", "station": station, "variable": "oxd"}
    ).json()
    assert full["unit"] == "mg/L" and [p["value"] for p in full["points"]] == [6.0, 8.0]

    ranged = client.get(
        "/api/readings",
        params={
            "source": "prueba",
            "station": station,
            "variable": "oxd",
            "from": "2026-12-07T15:00:00Z",
        },
    ).json()
    assert [p["value"] for p in ranged["points"]] == [8.0]

    bucketed = client.get(
        "/api/readings",
        params={"source": "prueba", "station": station, "variable": "oxd", "bucket": "1d"},
    ).json()
    assert [p["value"] for p in bucketed["points"]] == [7.0]


def test_invalid_bucket_is_422(client):
    r = client.get("/api/readings", params={"station": "s", "variable": "oxd", "bucket": "zz"})
    assert r.status_code == 422


def test_messages_quarantine_tab_keeps_the_original(client):
    rows = client.get("/api/messages", params={"status": "quarantine"}).json()

    assert len(rows) == 1
    assert rows[0]["payload"] == "{roto" and rows[0]["error"] and rows[0]["status"] == "quarantine"


def test_messages_limit_is_validated(client):
    assert client.get("/api/messages", params={"limit": 0}).status_code == 422
    assert len(client.get("/api/messages", params={"limit": 1}).json()) == 1


def test_cors_allows_the_vite_dev_server(client):
    r = client.get("/api/health", headers={"Origin": "http://localhost:5173"})

    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_websocket_pushes_new_readings_for_the_chosen_source(client, repo):
    with client.websocket_connect("/api/ws?source=prueba") as ws:
        process_message(repo, TOPIC, _payload("2026-12-07T11:00:00-05:00", 1.5), "broker", NOW)
        process_message(repo, TOPIC, _payload("2026-12-07T12:00:00-05:00", 2.5), "prueba", NOW)

        message = ws.receive_json()

    assert message["type"] == "reading"
    assert message["data"]["value"] == 2.5 and message["data"]["source"] == "prueba"
    assert message["data"]["time"] == "2026-12-07T17:00:00Z"


def test_websocket_rejects_unknown_source(client):
    from starlette.websockets import WebSocketDisconnect

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/api/ws?source=otra") as ws:
            ws.receive_json()


def test_latest_readings_trace_back_to_their_original_message(client):
    rows = client.get("/api/readings/latest", params={"source": "prueba"}).json()
    oxd = next(r for r in rows if r["variable"] == "oxd")

    assert oxd["received_at"].endswith("Z")
    original = client.get(f"/api/messages/{oxd['raw_message_id']}").json()
    assert original["source"] == "prueba" and '"oxd":8.0' in original["payload"]


def test_message_by_id_is_404_when_missing(client):
    assert client.get("/api/messages/999").status_code == 404


def test_summary_counts_messages_readings_and_stations_per_source(client):
    prueba = client.get("/api/summary", params={"source": "prueba"}).json()
    broker = client.get("/api/summary", params={"source": "broker"}).json()

    assert prueba["valid_messages"] == 2 and prueba["quarantined_messages"] == 0
    assert prueba["readings"] == 3 and prueba["stations"] == 1
    assert prueba["first_received_at"].endswith("Z") and prueba["last_received_at"].endswith("Z")
    assert broker["valid_messages"] == 1 and broker["quarantined_messages"] == 1
    assert broker["readings"] == 1 and broker["stations"] == 1


def test_summary_of_an_empty_source_has_no_dates():
    settings = Settings(ws_poll_seconds=0.02, heartbeat_seconds=30)
    with TestClient(create_app(MemoryRepository(), settings)) as c:
        body = c.get("/api/summary", params={"source": "broker"}).json()

    assert body["valid_messages"] == 0 and body["readings"] == 0
    assert body["first_received_at"] is None and body["last_received_at"] is None
