"""Monteria 2024 test dataset: xlsx rows -> S4-format MQTT messages.

The file is read from its original location; it is never copied into the repository.
Hourly timestamps in the file carry no timezone and are treated as America/Bogota
(the parser applies that rule to messages without timezone).
"""

from __future__ import annotations

import json
import math
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

import openpyxl

TOPIC = "ES/Monteria/1/MED/LECTURA"
PRODUCTIVE_UNIT = 1
POND = 1

# variable key -> function that recognizes the column header (the header encoding of the
# degree sign varies between exports, so match on the text before the unit).
COLUMNS: dict[str, str] = {
    "oxd": "Dissolved Oxygen (",
    "t_agua": "Temperature (",
    "t_amb": "Average Temperature (",
    "ph": "pH",
    "turbidez": "Turbidity (",
}


@dataclass(frozen=True, slots=True)
class DatasetRow:
    time: datetime  # naive, local (America/Bogota)
    values: dict[str, float]


def _match_column(header: str, prefix: str) -> bool:
    return header == prefix if prefix == "pH" else header.startswith(prefix)


def _number(cell: object) -> float | None:
    if isinstance(cell, bool) or not isinstance(cell, int | float):
        return None
    value = float(cell)
    return value if math.isfinite(value) else None


def read_rows(path: Path | str) -> Iterator[DatasetRow]:
    workbook = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        sheet = workbook.worksheets[0]
        rows = sheet.iter_rows(values_only=True)
        header = [str(c) if c is not None else "" for c in next(rows)]
        if "Datetime" not in header:
            raise ValueError("The sheet has no 'Datetime' column")
        time_idx = header.index("Datetime")
        indexes: dict[str, int] = {}
        for key, prefix in COLUMNS.items():
            found = [i for i, h in enumerate(header) if _match_column(h, prefix)]
            if not found:
                raise ValueError(f"Column for {key!r} ({prefix!r}) not found")
            indexes[key] = found[0]
        for row in rows:
            stamp = row[time_idx]
            if not isinstance(stamp, datetime):
                continue
            values: dict[str, float] = {}
            for key, idx in indexes.items():
                number = _number(row[idx])
                if number is not None:  # a missing cell stays missing: never filled
                    values[key] = number
            if values:
                yield DatasetRow(stamp, values)
    finally:
        workbook.close()


def row_to_message(row: DatasetRow, time: datetime | None = None) -> tuple[str, str]:
    """Build (topic, payload) in the format of the real platform (S4)."""
    stamp = (time or row.time).replace(microsecond=0)
    payload = {
        "unidad_productiva": PRODUCTIVE_UNIT,
        "estanque_id": POND,
        "t_medida": stamp.isoformat(),
        "valores": row.values,
    }
    return TOPIC, json.dumps(payload, separators=(",", ":"))
