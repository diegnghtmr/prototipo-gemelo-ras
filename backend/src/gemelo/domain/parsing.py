"""Message parsing rules (quality rules S5). Pure: no I/O.

Decisions
- The original payload is always kept in ``ParseResult.raw``.
- Structural problems (bad JSON, missing ``valores``/``t_medida``/``estanque_id``, bad
  timestamp, no usable numeric value) quarantine the whole message with an error string.
- A non-numeric value (string, null, bool, NaN, Infinity) is flagged and left out; the other
  values of the same message are still stored. The flags go to ``raw.error`` while the status
  stays ``valid``. If no numeric value remains, the message is quarantined.
- Unknown variable keys are stored as readings with ``unit = None`` and mentioned in
  ``raw.error``; they are never silently ignored. Gaps are never filled and no zero is invented.
- ``t_medida`` without timezone is America/Bogota; everything is stored in UTC.
"""

from __future__ import annotations

import json
import math
from datetime import UTC, datetime
from zoneinfo import ZoneInfo

from .models import KNOWN_UNITS, ParseResult, RawMessage, Reading, Station

BOGOTA = ZoneInfo("America/Bogota")


def parse_message(
    topic: str,
    payload: str | bytes,
    received_at: datetime,
    source: str,
) -> ParseResult:
    notes: list[str] = []
    if isinstance(payload, bytes):
        try:
            text = payload.decode("utf-8")
        except UnicodeDecodeError:
            text = _safe(payload.decode("utf-8", "backslashreplace"))
            notes.append("El payload no es UTF-8 válido")
            return _quarantine(received_at, source, topic, text, notes)
    else:
        text = payload

    text = _safe(text)

    try:
        data = json.loads(text)
    except ValueError as exc:
        return _quarantine(received_at, source, topic, text, [f"JSON mal formado: {exc}"])
    if not isinstance(data, dict):
        return _quarantine(received_at, source, topic, text, ["El JSON no es un objeto"])

    missing = [f for f in ("estanque_id", "t_medida", "valores") if data.get(f) in (None, "")]
    if missing:
        return _quarantine(
            received_at, source, topic, text, [f"Falta el campo obligatorio: {', '.join(missing)}"]
        )

    valores = data["valores"]
    if not isinstance(valores, dict) or not valores:
        return _quarantine(
            received_at, source, topic, text, ["El campo valores debe ser un objeto no vacío"]
        )

    time = _parse_time(data["t_medida"])
    if time is None:
        return _quarantine(
            received_at,
            source,
            topic,
            text,
            [f"t_medida no es una fecha válida: {data['t_medida']!r}"],
        )

    segments = topic.split("/")
    site = segments[1] if len(segments) > 1 else ""
    unit = data.get("unidad_productiva")
    unit = str(unit) if unit not in (None, "") else site
    if not unit and not site:
        return _quarantine(
            received_at, source, topic, text, ["No se pudo determinar la unidad productiva"]
        )
    pond = str(data["estanque_id"])
    key = f"{source}:{site}/{unit}/{pond}"

    readings: list[Reading] = []
    unknown: list[str] = []
    for name, value in valores.items():
        number = _as_number(value)
        if number is None:
            notes.append(f"Valor no numérico descartado: {name}={value!r}")
            continue
        if name not in KNOWN_UNITS:
            unknown.append(name)
        readings.append(
            Reading(time, received_at, source, key, str(name), number, KNOWN_UNITS.get(name))
        )
    if unknown:
        notes.append(f"Variables desconocidas guardadas sin unidad: {', '.join(unknown)}")
    if not readings:
        return _quarantine(received_at, source, topic, text, notes or ["Sin valores numéricos"])

    station = Station(key, source, unit, pond, topic, received_at, received_at, False)
    raw = RawMessage(received_at, source, topic, text, "valid", "; ".join(notes) or None)
    return ParseResult(raw, station, tuple(readings))


def _quarantine(
    received_at: datetime, source: str, topic: str, text: str, notes: list[str]
) -> ParseResult:
    raw = RawMessage(received_at, source, topic, text, "quarantine", "; ".join(notes))
    return ParseResult(raw)


def _as_number(value: object) -> float | None:
    if isinstance(value, bool) or not isinstance(value, int | float):
        return None
    number = float(value)
    return number if math.isfinite(number) else None


def _parse_time(value: object) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value.strip())
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=BOGOTA)
    return parsed.astimezone(UTC)


def _safe(text: str) -> str:
    """PostgreSQL text cannot hold NUL; keep a visible escape instead."""
    return text.replace(chr(0), "<NUL>")
