from datetime import UTC, datetime

from gemelo.domain.parsing import parse_message

RECEIVED = datetime(2026, 12, 7, 15, 0, tzinfo=UTC)
TOPIC = "ES/Tebaida/1/MED/LECTURA"


def _parse(payload: str, topic: str = TOPIC, source: str = "broker"):
    return parse_message(topic, payload, RECEIVED, source)


def test_valid_message_yields_readings_and_station():
    payload = (
        '{"unidad_productiva": 1, "estanque_id": 2, "t_medida": "2026-12-07T09:00:00-05:00",'
        ' "valores": {"oxd": 6.5, "t_agua": 27.1}}'
    )
    result = _parse(payload)

    assert result.raw.status == "valid"
    assert result.raw.error is None
    assert result.raw.payload == payload
    assert result.raw.topic == TOPIC
    assert result.raw.source == "broker"
    assert {(r.variable, r.value) for r in result.readings} == {("oxd", 6.5), ("t_agua", 27.1)}
    assert all(r.time == datetime(2026, 12, 7, 14, 0, tzinfo=UTC) for r in result.readings)
    assert all(r.received_at == RECEIVED and r.source == "broker" for r in result.readings)
    assert result.station is not None
    assert result.station.key == "broker:Tebaida/1/2"
    assert result.station.productive_unit == "1"
    assert result.station.pond == "2"
    assert result.station.configured is False
    assert all(r.station_key == result.station.key for r in result.readings)


def _msg(**overrides) -> str:
    import json

    base = {
        "unidad_productiva": "Tebaida",
        "estanque_id": 1,
        "t_medida": "2026-12-07T09:00:00-05:00",
        "valores": {"oxd": 6.5},
    }
    base.update(overrides)
    return json.dumps({k: v for k, v in base.items() if v is not ...})


def test_malformed_json_goes_to_quarantine_keeping_original():
    result = _parse("{not json")

    assert result.quarantined
    assert result.raw.payload == "{not json"
    assert result.raw.error and "JSON" in result.raw.error
    assert result.readings == ()
    assert result.station is None


def test_non_object_json_goes_to_quarantine():
    result = _parse("[1, 2, 3]")

    assert result.quarantined
    assert result.raw.error


import pytest  # noqa: E402


@pytest.mark.parametrize("missing", ["valores", "t_medida", "estanque_id"])
def test_missing_required_field_goes_to_quarantine_naming_the_field(missing):
    result = _parse(_msg(**{missing: ...}))

    assert result.quarantined
    assert missing in (result.raw.error or "")
    assert result.readings == ()


@pytest.mark.parametrize("valores", [{}, [], "oxd", None])
def test_empty_or_invalid_valores_goes_to_quarantine(valores):
    result = _parse(_msg(valores=valores))

    assert result.quarantined
    assert "valores" in (result.raw.error or "")


def test_unparseable_t_medida_goes_to_quarantine():
    result = _parse(_msg(t_medida="ayer por la tarde"))

    assert result.quarantined
    assert "t_medida" in (result.raw.error or "")


def test_invalid_utf8_goes_to_quarantine_keeping_a_readable_copy():
    result = _parse(b'{"a": "\xff"}')

    assert result.quarantined
    assert "UTF-8" in (result.raw.error or "")
    assert r"\xff" in result.raw.payload


def test_t_medida_without_timezone_is_bogota_stored_as_utc():
    result = _parse(_msg(t_medida="2026-12-07 09:00:00"))

    assert result.readings[0].time == datetime(2026, 12, 7, 14, 0, tzinfo=UTC)


def test_t_medida_with_timezone_is_respected():
    result = _parse(_msg(t_medida="2026-12-07T09:00:00+00:00"))

    assert result.readings[0].time == datetime(2026, 12, 7, 9, 0, tzinfo=UTC)


def test_t_medida_with_z_suffix_is_utc():
    result = _parse(_msg(t_medida="2026-12-07T09:00:00Z"))

    assert result.readings[0].time == datetime(2026, 12, 7, 9, 0, tzinfo=UTC)


def test_unknown_keys_are_kept_with_null_unit_and_noted_in_error():
    result = _parse(_msg(valores={"oxd": 6.5, "conductividad": 480}))

    by_var = {r.variable: r for r in result.readings}
    assert by_var["conductividad"].value == 480.0
    assert by_var["conductividad"].unit is None
    assert by_var["oxd"].unit == "mg/L"
    assert not result.quarantined
    assert "conductividad" in (result.raw.error or "")


def test_non_numeric_value_is_flagged_without_dropping_the_others():
    result = _parse(_msg(valores={"oxd": 6.5, "ph": "alto", "t_agua": None, "t_amb": True}))

    assert [r.variable for r in result.readings] == ["oxd"]
    assert not result.quarantined
    for name in ("ph", "t_agua", "t_amb"):
        assert name in (result.raw.error or "")


def test_message_with_only_non_numeric_values_goes_to_quarantine():
    result = _parse(_msg(valores={"oxd": "n/a"}))

    assert result.quarantined
    assert "oxd" in (result.raw.error or "")
    assert result.readings == ()


def test_nan_and_infinity_are_not_numeric():
    result = _parse(
        '{"unidad_productiva":1,"estanque_id":1,"t_medida":"2026-12-07T09:00:00Z",'
        '"valores":{"oxd":NaN,"ph":7.1,"t_amb":Infinity}}'
    )

    assert [r.variable for r in result.readings] == ["ph"]


def test_zero_is_a_real_value_and_is_kept():
    result = _parse(_msg(valores={"oxd": 0}))

    assert [(r.variable, r.value) for r in result.readings] == [("oxd", 0.0)]


def test_station_key_uses_source_topic_site_unit_and_pond():
    a = _parse(_msg(), topic="ES/Tebaida/1/MED/LECTURA", source="broker")
    b = _parse(_msg(), topic="ES/Monteria/1/MED/LECTURA", source="prueba")

    assert a.station.key == "broker:Tebaida/Tebaida/1"
    assert b.station.key == "prueba:Monteria/Tebaida/1"
    assert a.station.key != b.station.key


def test_unit_falls_back_to_topic_when_payload_omits_it():
    result = _parse(_msg(unidad_productiva=...), topic="ES/Tebaida/1/MED/LECTURA")

    assert result.station.productive_unit == "Tebaida"


def test_nul_characters_are_made_safe_for_storage():
    result = _parse("{bad\x00}")

    assert "\x00" not in result.raw.payload
