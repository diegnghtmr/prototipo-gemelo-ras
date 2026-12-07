"""Pure domain types. No I/O, no framework imports."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Literal

Source = Literal["broker", "prueba"]
Status = Literal["valid", "quarantine"]

SOURCES: tuple[str, ...] = ("broker", "prueba")


@dataclass(frozen=True, slots=True)
class Variable:
    key: str
    name: str
    unit: str | None


KNOWN_VARIABLES: tuple[Variable, ...] = (
    Variable("oxd", "Oxígeno disuelto", "mg/L"),
    Variable("t_agua", "Temperatura del agua", "°C"),
    Variable("t_amb", "Temperatura ambiente", "°C"),
    Variable("ph", "pH", "pH"),
    Variable("turbidez", "Turbidez", "NTU"),
)
KNOWN_UNITS: dict[str, str | None] = {v.key: v.unit for v in KNOWN_VARIABLES}


@dataclass(frozen=True, slots=True)
class RawMessage:
    """The original message, always kept as received."""

    received_at: datetime
    source: str
    topic: str
    payload: str
    status: Status
    error: str | None = None


@dataclass(frozen=True, slots=True)
class Station:
    key: str
    source: str
    productive_unit: str
    pond: str
    topic: str
    first_seen: datetime
    last_seen: datetime
    configured: bool = False


@dataclass(frozen=True, slots=True)
class Reading:
    time: datetime
    received_at: datetime
    source: str
    station_key: str
    variable: str
    value: float
    unit: str | None
    raw_message_id: int | None = None


@dataclass(frozen=True, slots=True)
class ParseResult:
    raw: RawMessage
    station: Station | None = None
    readings: tuple[Reading, ...] = field(default_factory=tuple)

    @property
    def quarantined(self) -> bool:
        return self.raw.status == "quarantine"
