import json
from datetime import UTC, datetime

from gemelo.adapters.memory import MemoryRepository
from gemelo.tools.dataset import TOPIC, read_rows, row_to_message
from gemelo.tools.importer import import_rows


def test_columns_are_mapped_by_s6_and_gaps_are_not_filled(tiny_xlsx):
    rows = list(read_rows(tiny_xlsx))

    assert rows[0].values == {
        "oxd": 6.3,
        "t_agua": 27.5,
        "t_amb": 29.1,
        "ph": 7.9,
        "turbidez": 3.3,
    }
    # missing oxygen and text turbidity stay missing; they are never turned into 0
    assert "oxd" not in rows[1].values and "turbidez" not in rows[1].values
    # a real zero is kept
    assert rows[2].values["oxd"] == 0.0
    # the lower-case scaled "ph" column is not the pH measurement
    assert rows[0].values["ph"] == 7.9


def test_row_becomes_an_s4_message(tiny_xlsx):
    topic, payload = row_to_message(next(iter(read_rows(tiny_xlsx))))

    data = json.loads(payload)
    assert topic == TOPIC == "ES/Monteria/1/MED/LECTURA"
    assert set(data) == {"unidad_productiva", "estanque_id", "t_medida", "valores"}
    assert data["t_medida"] == "2024-01-01T00:00:00"
    assert data["valores"]["oxd"] == 6.3


def test_import_is_idempotent_and_keeps_bogota_time(tiny_xlsx):
    repo = MemoryRepository()

    first = import_rows(repo, read_rows(tiny_xlsx))
    second = import_rows(repo, read_rows(tiny_xlsx))

    assert first == (3, 0) and second == (0, 3)
    assert len(repo.list_messages("prueba", None, 100)) == 3
    station = repo.list_stations("prueba")[0]
    series = repo.series("prueba", station.key, "oxd", None, None, None)
    assert series[0] == (datetime(2024, 1, 1, 5, 0, tzinfo=UTC), 6.3)  # 00:00 Bogota = 05:00 UTC
    assert len(series) == 2  # the empty cell produced no reading
