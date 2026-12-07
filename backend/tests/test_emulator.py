import json
from datetime import datetime

import pytest

from gemelo.tools import emulator
from gemelo.tools.dataset import read_rows


def test_remote_hosts_are_refused_without_allow_host():
    with pytest.raises(SystemExit) as exc:
        emulator.check_host("broker.example.org", allow_host=False)
    assert "--allow-host" in str(exc.value)


@pytest.mark.parametrize("host", ["localhost", "127.0.0.1", "mosquitto", "LOCALHOST"])
def test_local_hosts_are_allowed(host):
    emulator.check_host(host, allow_host=False)


def test_allow_host_overrides():
    emulator.check_host("10.0.0.5", allow_host=True)


def test_main_refuses_a_remote_host_before_touching_the_network(tiny_xlsx):
    with pytest.raises(SystemExit):
        emulator.main(["--file", str(tiny_xlsx), "--host", "broker.example.org"])


def test_default_host_is_local_even_if_mqtt_host_points_elsewhere(monkeypatch):
    monkeypatch.setenv("MQTT_HOST", "broker.example.org")

    assert emulator.build_parser().parse_args([]).host == "localhost"


def test_plan_spaces_messages_by_speed(tiny_xlsx):
    rows = list(read_rows(tiny_xlsx))
    now = datetime(2026, 12, 7, 10, 0)

    delays = [d for d, _, _ in emulator.plan(rows, speed=3600, shift_to_now=False, now=now)]

    assert delays == [0.0, 1.0, 1.0]  # one dataset hour per real second


def test_speed_zero_publishes_without_delay(tiny_xlsx):
    rows = list(read_rows(tiny_xlsx))

    delays = [d for d, _, _ in emulator.plan(rows, 0, False, datetime(2026, 12, 7))]

    assert delays == [0.0, 0.0, 0.0]


def test_max_rate_paces_a_burst_so_the_broker_queue_does_not_overflow(tiny_xlsx):
    rows = list(read_rows(tiny_xlsx))

    delays = [d for d, _, _ in emulator.plan(rows, 0, False, datetime(2026, 12, 7), max_rate=50)]

    assert delays == [0.0, 0.02, 0.02]


def test_max_rate_never_shortens_the_gap_given_by_speed(tiny_xlsx):
    rows = list(read_rows(tiny_xlsx))

    delays = [d for d, _, _ in emulator.plan(rows, 3600, False, datetime(2026, 12, 7), max_rate=50)]

    assert delays == [0.0, 1.0, 1.0]


def test_cli_defaults_to_a_paced_rate():
    args = emulator.build_parser().parse_args([])

    assert args.max_rate == 50


def test_shift_to_now_stamps_the_last_row_with_now(tiny_xlsx):
    rows = list(read_rows(tiny_xlsx))
    now = datetime(2026, 12, 7, 10, 30, 0)

    stamps = [json.loads(p)["t_medida"] for _, _, p in emulator.plan(rows, 0, True, now)]

    assert stamps == ["2026-12-07T08:30:00", "2026-12-07T09:30:00", "2026-12-07T10:30:00"]


def test_run_publishes_every_row_in_order_and_sleeps(tiny_xlsx):
    rows = list(read_rows(tiny_xlsx))
    sent, slept = [], []

    count = emulator.run(rows, lambda t, p: sent.append((t, p)), 3600, False, slept.append)

    assert count == 3 and slept == [1.0, 1.0]
    assert [json.loads(p)["t_medida"] for _, p in sent][0] == "2024-01-01T00:00:00"
