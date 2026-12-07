"""Time-bucket parsing for aggregated series (``bucket=15m|1h|1d``)."""

from __future__ import annotations

import re
from datetime import timedelta

_PATTERN = re.compile(r"^(\d{1,4})(s|m|h|d)$")
_UNITS = {"s": "seconds", "m": "minutes", "h": "hours", "d": "days"}


def parse_bucket(value: str) -> timedelta:
    match = _PATTERN.match(value.strip().lower())
    if not match or int(match.group(1)) == 0:
        raise ValueError(f"Invalid bucket {value!r}; use e.g. 15m, 1h or 1d")
    return timedelta(**{_UNITS[match.group(2)]: int(match.group(1))})
