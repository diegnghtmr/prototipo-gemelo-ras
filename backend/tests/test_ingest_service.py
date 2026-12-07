from datetime import UTC, datetime, timedelta

import pytest

from gemelo.adapters.memory import MemoryRepository
from gemelo.domain.buckets import parse_bucket
from gemelo.ingest.service import process_message

NOW = datetime(2026, 12, 7, 15, 0, tzinfo=UTC)
TOPIC = "ES/Tebaida/1/MED/LECTURA"
OK = (
    '{"unidad_productiva":1,"estanque_id":1,"t_medida":"%s","valores":{"oxd":%s,"conductividad":4}}'
)


@pytest.fixture
def repo():
    return MemoryRepository()


def test_valid_message_creates_unconfigured_station_and_readings(repo):
    process_message(repo, TOPIC, OK % ("2026-12-07T10:00:00-05:00", 6.5), "broker", NOW)

    [station] = repo.list_stations("broker")
    assert station.configured is False
    assert station.topic == TOPIC
    latest = {r.variable: r.value for r in repo.latest_readings("broker", station.key)}
    assert latest == {"oxd": 6.5, "conductividad": 4.0}


def test_invalid_message_is_stored_in_quarantine_and_creates_nothing_else(repo):
    process_message(repo, TOPIC, "garbage", "broker", NOW)

    [message] = repo.list_messages("broker", "quarantine", 10)
    assert message.payload == "garbage"
    assert message.error
    assert repo.list_stations(None) == []
    assert repo.latest_readings(None, None) == []


def test_every_message_is_kept_even_when_readings_repeat(repo):
    for _ in range(2):
        process_message(repo, TOPIC, OK % ("2026-12-07T10:00:00-05:00", 6.5), "broker", NOW)

    assert len(repo.list_messages("broker", None, 10)) == 2
    station = repo.list_stations("broker")[0]
    assert len(repo.series("broker", station.key, "oxd", None, None, None)) == 1


def test_sources_never_mix(repo):
    process_message(repo, TOPIC, OK % ("2026-12-07T10:00:00-05:00", 6.5), "broker", NOW)
    process_message(repo, TOPIC, OK % ("2026-12-07T10:00:00-05:00", 9.9), "prueba", NOW)

    assert {s.source for s in repo.list_stations("broker")} == {"broker"}
    assert {r.value for r in repo.latest_readings("prueba", None) if r.variable == "oxd"} == {9.9}
    assert len(repo.list_stations(None)) == 2


def test_unknown_variable_is_listed_as_not_known(repo):
    process_message(repo, TOPIC, OK % ("2026-12-07T10:00:00-05:00", 6.5), "broker", NOW)

    by_key = {v.key: v for v in repo.list_variables()}
    assert by_key["oxd"].known is True
    assert by_key["conductividad"].known is False
    assert by_key["conductividad"].unit is None


def test_series_with_bucket_averages_per_bucket(repo):
    for minute, value in [(0, 1.0), (20, 3.0), (60, 10.0)]:
        stamp = (datetime(2026, 12, 7, 10, 0, tzinfo=UTC) + timedelta(minutes=minute)).isoformat()
        process_message(repo, TOPIC, OK % (stamp, value), "broker", NOW)
    station = repo.list_stations("broker")[0]

    points = repo.series("broker", station.key, "oxd", None, None, parse_bucket("1h"))

    assert [v for _, v in points] == [2.0, 10.0]


def test_new_readings_are_found_after_a_cursor(repo):
    process_message(repo, TOPIC, OK % ("2026-12-07T10:00:00-05:00", 1), "broker", NOW)
    cursor = repo.max_raw_id()
    process_message(repo, TOPIC, OK % ("2026-12-07T11:00:00-05:00", 2), "broker", NOW)

    assert {r.value for r in repo.readings_after(cursor, 100) if r.variable == "oxd"} == {2.0}


@pytest.mark.parametrize("bad", ["", "0h", "abc", "5w", "-1h"])
def test_invalid_bucket_is_rejected(bad):
    with pytest.raises(ValueError):
        parse_bucket(bad)
