"""API response models. Times are serialized as ISO 8601 UTC."""

from __future__ import annotations

from datetime import UTC, datetime

from pydantic import BaseModel, field_serializer


class _UtcModel(BaseModel):
    @field_serializer("*", when_used="json", check_fields=False)
    def _utc(self, value: object):
        if isinstance(value, datetime):
            return value.astimezone(UTC).isoformat().replace("+00:00", "Z")
        return value


class SourceHealth(_UtcModel):
    connected: bool
    last_message_at: datetime | None


class Health(BaseModel):
    status: str
    db: bool
    sources: dict[str, SourceHealth]


class VariableOut(BaseModel):
    key: str
    name: str
    unit: str | None
    known: bool


class StationOut(_UtcModel):
    key: str
    source: str
    productive_unit: str
    pond: str
    topic: str
    first_seen: datetime
    last_seen: datetime
    configured: bool


class ReadingOut(_UtcModel):
    station_key: str
    variable: str
    value: float
    unit: str | None
    time: datetime
    source: str
    received_at: datetime
    raw_message_id: int | None


class SummaryOut(_UtcModel):
    source: str
    valid_messages: int
    quarantined_messages: int
    readings: int
    stations: int
    first_received_at: datetime | None
    last_received_at: datetime | None


class Point(_UtcModel):
    time: datetime
    value: float


class SeriesOut(BaseModel):
    variable: str
    unit: str | None
    points: list[Point]


class MessageOut(_UtcModel):
    id: int
    received_at: datetime
    source: str
    topic: str
    payload: str
    status: str
    error: str | None
