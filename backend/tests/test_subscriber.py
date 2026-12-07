import inspect
from types import SimpleNamespace

import paho.mqtt.client as mqtt

from gemelo.adapters.memory import MemoryRepository
from gemelo.ingest import subscriber
from gemelo.ingest.subscriber import MqttIngest, build_client
from gemelo.settings import Settings


class FakeClient:
    def __init__(self):
        self.calls = []

    def subscribe(self, topic, qos=0):
        self.calls.append(("subscribe", topic, qos))

    def ack(self, mid, qos):
        self.calls.append(("ack", mid, qos))

    def connect_async(self, host, port, **kwargs):
        self.calls.append(("connect_async", host, port, kwargs))

    def loop_forever(self, **kwargs):
        self.calls.append(("loop_forever", kwargs))

    def disconnect(self):
        self.calls.append(("disconnect",))


def _settings(**kw):
    return Settings(mqtt_host="broker.test", mqtt_topic="ES/+/+/MED/LECTURA", source="broker", **kw)


def test_client_uses_mqtt5_api_v2_and_its_own_client_id():
    client = build_client(_settings(mqtt_client_id="gemelo-test"))

    assert client.protocol == mqtt.MQTTv5
    assert client._client_id == b"gemelo-test"


def test_default_client_id_is_per_source():
    assert _settings().client_id == "gemelo-ras-ingest-broker"


def test_subscribes_with_qos1_on_every_connect():
    fake = FakeClient()
    ingest = MqttIngest(_settings(), MemoryRepository(), client=fake)

    ingest._on_connect(fake, None, SimpleNamespace(session_present=False), _ok(), None)
    ingest._on_connect(fake, None, SimpleNamespace(session_present=True), _ok(), None)

    assert fake.calls.count(("subscribe", "ES/+/+/MED/LECTURA", 1)) == 2


def test_connect_uses_persistent_session_with_expiry():
    fake = FakeClient()
    MqttIngest(_settings(), MemoryRepository(), client=fake).run_forever()

    _, host, port, kwargs = fake.calls[0]
    assert (host, port) == ("broker.test", 1883)
    assert kwargs["clean_start"] is False
    assert kwargs["properties"].SessionExpiryInterval > 0
    assert fake.calls[1] == ("loop_forever", {"retry_first_connection": True})


def test_message_is_stored_then_acknowledged():
    fake, repo = FakeClient(), MemoryRepository()
    ingest = MqttIngest(_settings(), repo, client=fake)
    payload = (
        b'{"unidad_productiva":1,"estanque_id":1,"t_medida":"2026-12-07T09:00:00",'
        b'"valores":{"oxd":6.5}}'
    )

    ingest._on_message(
        fake, None, SimpleNamespace(topic="ES/Tebaida/1/MED/LECTURA", payload=payload, mid=7, qos=1)
    )

    assert repo.latest_readings("broker", None)[0].value == 6.5
    assert ("ack", 7, 1) in fake.calls


def test_garbage_is_quarantined_and_still_acknowledged():
    fake, repo = FakeClient(), MemoryRepository()
    ingest = MqttIngest(_settings(), repo, client=fake)

    ingest._on_message(
        fake, None, SimpleNamespace(topic="ES/x/1/MED/LECTURA", payload=b"\xff\xfe", mid=1, qos=1)
    )

    assert repo.list_messages("broker", "quarantine", 10)
    assert ("ack", 1, 1) in fake.calls


def test_unstored_message_is_not_acknowledged(monkeypatch):
    fake = FakeClient()
    monkeypatch.setattr(subscriber.time, "sleep", lambda s: None)

    class Broken(MemoryRepository):
        def save(self, result):
            raise RuntimeError("db down")

    ingest = MqttIngest(_settings(), Broken(), client=fake)
    ingest._on_message(fake, None, SimpleNamespace(topic="t", payload=b"{}", mid=3, qos=1))

    assert not any(c[0] == "ack" for c in fake.calls)


def test_heartbeat_marks_connected_state():
    fake, repo = FakeClient(), MemoryRepository()
    ingest = MqttIngest(_settings(), repo, client=fake)

    ingest._on_connect(fake, None, SimpleNamespace(session_present=False), _ok(), None)
    assert repo.source_statuses()["broker"].connected is True
    ingest._on_disconnect(fake, None, None, _ok(), None)
    assert repo.source_statuses()["broker"].connected is False


def test_subscriber_never_publishes():
    source = inspect.getsource(subscriber)

    assert ".publish(" not in source


def _ok():
    return SimpleNamespace(is_failure=False)
