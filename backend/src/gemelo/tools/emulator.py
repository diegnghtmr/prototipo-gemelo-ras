"""Replay the Monteria rows as MQTT messages (format S4) to a LOCAL broker only.

    python -m gemelo.tools.emulator --file data.xlsx --speed 3600 --shift-to-now

The broker host is NOT read from MQTT_HOST: that variable may point to the real broker.
The default is ``localhost``; any other host (except the compose service ``mosquitto``)
is refused unless ``--allow-host`` is passed explicitly.
"""

from __future__ import annotations

import argparse
import os
import sys
import time as clock
from collections.abc import Callable, Iterator
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from gemelo.tools.dataset import DatasetRow, read_rows, row_to_message

LOCAL_HOSTS = frozenset({"localhost", "127.0.0.1", "::1", "mosquitto"})
BOGOTA = ZoneInfo("America/Bogota")


class HostNotAllowedError(SystemExit):
    pass


def check_host(host: str, allow_host: bool) -> None:
    if host.lower() in LOCAL_HOSTS or allow_host:
        return
    raise HostNotAllowedError(
        f"Refusing to publish to {host!r}: the emulator only targets a local broker. "
        "Pass --allow-host to override explicitly."
    )


def plan(
    rows: list[DatasetRow],
    speed: float,
    shift_to_now: bool,
    now: datetime,
    max_rate: float = 0.0,
) -> Iterator[tuple[float, str, str]]:
    """Yield (delay_seconds_before_publish, topic, payload) in chronological order.

    ``max_rate`` caps messages per second. A burst faster than the subscriber can store
    overflows the broker's per-client queue (Mosquitto drops outgoing messages), so a
    replay at ``speed=0`` must still be paced.
    """
    min_gap = 1.0 / max_rate if max_rate > 0 else 0.0
    if not rows:
        return
    offset = timedelta(0)
    if shift_to_now:
        # last row lands on "now"; earlier rows stay in the past, never in the future
        offset = now.replace(tzinfo=None) - rows[-1].time
    previous: datetime | None = None
    for row in rows:
        gap = 0.0
        if previous is not None and speed > 0:
            gap = (row.time - previous).total_seconds() / speed
        if previous is not None:
            gap = max(gap, min_gap)
        previous = row.time
        topic, payload = row_to_message(row, row.time + offset)
        yield max(gap, 0.0), topic, payload


def run(
    rows: list[DatasetRow],
    publish: Callable[[str, str], None],
    speed: float,
    shift_to_now: bool,
    sleep: Callable[[float], None] = clock.sleep,
    now: datetime | None = None,
    max_rate: float = 0.0,
) -> int:
    count = 0
    start = now or datetime.now(BOGOTA)
    for delay, topic, payload in plan(rows, speed, shift_to_now, start, max_rate):
        if delay:
            sleep(delay)
        publish(topic, payload)
        count += 1
    return count


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="gemelo.tools.emulator",
        description="Publish the Monteria 2024 rows as S4 MQTT messages to a local broker.",
    )
    parser.add_argument("--file", default=os.environ.get("DATASET_PATH"), help="path to the xlsx")
    parser.add_argument("--host", default="localhost", help="broker host (local only by default)")
    parser.add_argument("--port", type=int, default=1883)
    parser.add_argument(
        "--speed",
        type=float,
        default=3600.0,
        help="time factor: 3600 = one dataset hour per real second; 0 = no delay (default 3600)",
    )
    parser.add_argument(
        "--shift-to-now",
        action="store_true",
        help="shift the timestamps so the last published row is stamped with the current time",
    )
    parser.add_argument(
        "--max-rate",
        type=float,
        default=50.0,
        help="max messages per second, so a fast replay does not overflow the broker queue "
        "(0 = unlimited; default 50)",
    )
    parser.add_argument("--start-row", type=int, default=0, help="first row to publish (0-based)")
    parser.add_argument("--limit", type=int, default=0, help="max rows to publish (0 = all)")
    parser.add_argument("--allow-host", action="store_true", help="allow a non-local broker host")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    check_host(args.host, args.allow_host)
    if not args.file or not os.path.isfile(args.file):
        parser.error("--file (or DATASET_PATH) must point to the dataset xlsx")

    rows = list(read_rows(args.file))[args.start_row :]
    if args.limit > 0:
        rows = rows[: args.limit]

    import paho.mqtt.client as mqtt

    client = mqtt.Client(
        callback_api_version=mqtt.CallbackAPIVersion.VERSION2,
        client_id="gemelo-ras-emulator",
        protocol=mqtt.MQTTv5,
    )
    client.connect(args.host, args.port, keepalive=60)
    client.loop_start()
    try:

        def publish(topic: str, payload: str) -> None:
            client.publish(topic, payload, qos=1).wait_for_publish(timeout=10)

        sent = run(rows, publish, args.speed, args.shift_to_now, max_rate=args.max_rate)
    finally:
        client.loop_stop()
        client.disconnect()
    print(f"Published {sent} messages to {args.host}:{args.port}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
