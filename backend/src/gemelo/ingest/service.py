"""Use case: parse one message and store it (valid or quarantined)."""

from __future__ import annotations

from datetime import UTC, datetime

from gemelo.domain.parsing import parse_message
from gemelo.ports.repository import Repository


def process_message(
    repo: Repository,
    topic: str,
    payload: str | bytes,
    source: str,
    received_at: datetime | None = None,
) -> int:
    """Parse and persist a message. Returns the raw message id. Never raises on bad input."""
    result = parse_message(topic, payload, received_at or datetime.now(UTC), source)
    return repo.save(result)
