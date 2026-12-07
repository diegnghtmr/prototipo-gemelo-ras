"""Driven port: everything the application needs from storage."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Protocol

from gemelo.domain.models import ParseResult, Reading, Station


@dataclass(frozen=True, slots=True)
class VariableInfo:
    key: str
    name: str
    unit: str | None
    known: bool


@dataclass(frozen=True, slots=True)
class StoredMessage:
    id: int
    received_at: datetime
    source: str
    topic: str
    payload: str
    status: str
    error: str | None


@dataclass(frozen=True, slots=True)
class IngestSummary:
    valid_messages: int
    quarantined_messages: int
    readings: int
    stations: int
    first_received_at: datetime | None
    last_received_at: datetime | None


@dataclass(frozen=True, slots=True)
class SourceStatus:
    connected: bool
    updated_at: datetime


class Repository(Protocol):
    def save(self, result: ParseResult) -> int:
        """Persist the raw message (always) plus station and readings; return the raw id."""
        ...

    def existing_payloads(self, source: str, topic: str) -> set[str]: ...

    def list_variables(self) -> list[VariableInfo]: ...

    def list_stations(self, source: str | None) -> list[Station]: ...

    def latest_readings(self, source: str | None, station: str | None) -> list[Reading]: ...

    def series(
        self,
        source: str | None,
        station: str,
        variable: str,
        start: datetime | None,
        end: datetime | None,
        bucket: timedelta | None,
    ) -> list[tuple[datetime, float]]: ...

    def list_messages(
        self, source: str | None, status: str | None, limit: int
    ) -> list[StoredMessage]: ...

    def get_message(self, message_id: int) -> StoredMessage | None: ...

    def ingest_summary(self, source: str) -> IngestSummary: ...

    def max_raw_id(self) -> int: ...

    def readings_after(self, raw_id: int, limit: int) -> list[Reading]: ...

    def set_source_status(self, source: str, connected: bool, at: datetime) -> None: ...

    def source_statuses(self) -> dict[str, SourceStatus]: ...

    def last_message_at(self) -> dict[str, datetime]: ...

    def ping(self) -> bool: ...
