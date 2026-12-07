"""In-memory repository: used by tests and as a reference for the SQL adapter."""

from __future__ import annotations

import threading
from dataclasses import replace
from datetime import UTC, datetime, timedelta

from gemelo.domain.models import KNOWN_VARIABLES, ParseResult, Reading, Station
from gemelo.ports.repository import IngestSummary, SourceStatus, StoredMessage, VariableInfo

_ORIGIN = datetime(2000, 1, 1, tzinfo=UTC)


class MemoryRepository:
    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._messages: list[StoredMessage] = []
        self._stations: dict[str, Station] = {}
        self._readings: dict[tuple[str, str, str, datetime], Reading] = {}
        self._status: dict[str, SourceStatus] = {}

    def save(self, result: ParseResult) -> int:
        with self._lock:
            raw = result.raw
            raw_id = len(self._messages) + 1
            self._messages.append(
                StoredMessage(
                    raw_id,
                    raw.received_at,
                    raw.source,
                    raw.topic,
                    raw.payload,
                    raw.status,
                    raw.error,
                )
            )
            station = result.station
            if station is not None:
                current = self._stations.get(station.key)
                if current is None:
                    self._stations[station.key] = station
                else:
                    self._stations[station.key] = replace(
                        current,
                        last_seen=max(current.last_seen, station.last_seen),
                        first_seen=min(current.first_seen, station.first_seen),
                    )
            for reading in result.readings:
                key = (reading.source, reading.station_key, reading.variable, reading.time)
                self._readings.setdefault(key, replace(reading, raw_message_id=raw_id))
            return raw_id

    def existing_payloads(self, source: str, topic: str) -> set[str]:
        with self._lock:
            return {m.payload for m in self._messages if m.source == source and m.topic == topic}

    def list_variables(self) -> list[VariableInfo]:
        with self._lock:
            known = {v.key for v in KNOWN_VARIABLES}
            infos = [VariableInfo(v.key, v.name, v.unit, True) for v in KNOWN_VARIABLES]
            extra = sorted({r.variable for r in self._readings.values()} - known)
            return infos + [VariableInfo(k, k, None, False) for k in extra]

    def list_stations(self, source: str | None) -> list[Station]:
        with self._lock:
            return sorted(
                (s for s in self._stations.values() if source in (None, s.source)),
                key=lambda s: s.key,
            )

    def latest_readings(self, source: str | None, station: str | None) -> list[Reading]:
        with self._lock:
            latest: dict[tuple[str, str], Reading] = {}
            for r in self._readings.values():
                if source not in (None, r.source) or station not in (None, r.station_key):
                    continue
                k = (r.station_key, r.variable)
                if k not in latest or r.time > latest[k].time:
                    latest[k] = r
            return sorted(latest.values(), key=lambda r: (r.station_key, r.variable))

    def series(
        self,
        source: str | None,
        station: str,
        variable: str,
        start: datetime | None,
        end: datetime | None,
        bucket: timedelta | None,
    ) -> list[tuple[datetime, float]]:
        with self._lock:
            rows = sorted(
                (r.time, r.value)
                for r in self._readings.values()
                if r.station_key == station
                and r.variable == variable
                and source in (None, r.source)
                and (start is None or r.time >= start)
                and (end is None or r.time <= end)
            )
        if bucket is None:
            return rows
        grouped: dict[datetime, list[float]] = {}
        for time, value in rows:
            slot = _ORIGIN + ((time - _ORIGIN) // bucket) * bucket
            grouped.setdefault(slot, []).append(value)
        return [(slot, sum(v) / len(v)) for slot, v in sorted(grouped.items())]

    def list_messages(
        self, source: str | None, status: str | None, limit: int
    ) -> list[StoredMessage]:
        with self._lock:
            rows = [
                m
                for m in self._messages
                if source in (None, m.source) and status in (None, m.status)
            ]
        return list(reversed(rows))[:limit]

    def get_message(self, message_id: int) -> StoredMessage | None:
        with self._lock:
            return next((m for m in self._messages if m.id == message_id), None)

    def ingest_summary(self, source: str) -> IngestSummary:
        with self._lock:
            mine = [m for m in self._messages if m.source == source]
            times = [m.received_at for m in mine]
            return IngestSummary(
                valid_messages=sum(m.status == "valid" for m in mine),
                quarantined_messages=sum(m.status == "quarantine" for m in mine),
                readings=sum(r.source == source for r in self._readings.values()),
                stations=sum(s.source == source for s in self._stations.values()),
                first_received_at=min(times, default=None),
                last_received_at=max(times, default=None),
            )

    def max_raw_id(self) -> int:
        with self._lock:
            return len(self._messages)

    def readings_after(self, raw_id: int, limit: int) -> list[Reading]:
        with self._lock:
            rows = [r for r in self._readings.values() if (r.raw_message_id or 0) > raw_id]
        return sorted(rows, key=lambda r: (r.raw_message_id or 0, r.variable))[:limit]

    def set_source_status(self, source: str, connected: bool, at: datetime) -> None:
        with self._lock:
            self._status[source] = SourceStatus(connected, at)

    def source_statuses(self) -> dict[str, SourceStatus]:
        with self._lock:
            return dict(self._status)

    def last_message_at(self) -> dict[str, datetime]:
        with self._lock:
            out: dict[str, datetime] = {}
            for m in self._messages:
                if m.source not in out or m.received_at > out[m.source]:
                    out[m.source] = m.received_at
            return out

    def ping(self) -> bool:
        return True
