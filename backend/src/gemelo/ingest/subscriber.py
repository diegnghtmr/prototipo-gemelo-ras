"""MQTT subscriber (paho-mqtt 2, MQTT v5). Read-only: this module never sends data to the broker.

- own client id, persistent session (clean_start=False, session expiry > 0)
- subscription QoS 1, re-issued on every (re)connect
- automatic reconnection with backoff
- messages are acknowledged only after they are stored, so an unstored message is redelivered
"""

from __future__ import annotations

import logging
import threading
import time
from datetime import UTC, datetime
from typing import Any

import paho.mqtt.client as mqtt
from paho.mqtt.packettypes import PacketTypes
from paho.mqtt.properties import Properties

from gemelo.ingest.service import process_message
from gemelo.ports.repository import Repository
from gemelo.settings import Settings

log = logging.getLogger("gemelo.ingest")

SESSION_EXPIRY_SECONDS = 7 * 24 * 3600
SAVE_ATTEMPTS = 3


def build_client(settings: Settings) -> mqtt.Client:
    client = mqtt.Client(
        callback_api_version=mqtt.CallbackAPIVersion.VERSION2,
        client_id=settings.client_id,
        protocol=mqtt.MQTTv5,
    )
    if settings.mqtt_username:
        client.username_pw_set(settings.mqtt_username, settings.mqtt_password or None)
    if settings.mqtt_tls:
        client.tls_set()
    client.reconnect_delay_set(min_delay=1, max_delay=60)
    client.manual_ack_set(True)
    return client


class MqttIngest:
    def __init__(
        self, settings: Settings, repo: Repository, client: mqtt.Client | None = None
    ) -> None:
        self._settings = settings
        self._repo = repo
        self._source = settings.source
        self._connected = False
        self._stop = threading.Event()
        self.client = client or build_client(settings)
        self.client.on_connect = self._on_connect
        self.client.on_disconnect = self._on_disconnect
        self.client.on_message = self._on_message

    # -- callbacks (paho network thread) ------------------------------------------------
    def _on_connect(self, client: Any, userdata: Any, flags: Any, reason_code: Any, props: Any):
        if getattr(reason_code, "is_failure", False):
            log.error("MQTT connection refused: %s", reason_code)
            return
        log.info("MQTT connected; session_present=%s", getattr(flags, "session_present", None))
        client.subscribe(self._settings.mqtt_topic, qos=1)
        self._set_connected(True)

    def _on_disconnect(
        self, client: Any, userdata: Any, flags: Any, reason_code: Any, props: Any
    ) -> None:
        log.warning("MQTT disconnected: %s", reason_code)
        self._set_connected(False)

    def _on_message(self, client: Any, userdata: Any, msg: Any) -> None:
        received_at = datetime.now(UTC)
        for attempt in range(1, SAVE_ATTEMPTS + 1):
            try:
                payload = bytes(msg.payload)
                process_message(self._repo, msg.topic, payload, self._source, received_at)
            except Exception:
                log.exception("Could not store message (attempt %d/%d)", attempt, SAVE_ATTEMPTS)
                time.sleep(1.0 * attempt)
                continue
            client.ack(msg.mid, msg.qos)
            return
        log.error("Message left unacknowledged; the broker will redeliver it: %s", msg.topic)

    # -- status ---------------------------------------------------------------------------
    def _set_connected(self, connected: bool) -> None:
        self._connected = connected
        self._heartbeat()

    def _heartbeat(self) -> None:
        try:
            self._repo.set_source_status(self._source, self._connected, datetime.now(UTC))
        except Exception:
            log.exception("Could not write the ingest heartbeat")

    def _heartbeat_loop(self) -> None:
        while not self._stop.wait(self._settings.heartbeat_seconds):
            self._heartbeat()

    # -- lifecycle ------------------------------------------------------------------------
    def run_forever(self) -> None:
        props = Properties(PacketTypes.CONNECT)
        props.SessionExpiryInterval = SESSION_EXPIRY_SECONDS
        threading.Thread(target=self._heartbeat_loop, daemon=True).start()
        self.client.connect_async(
            self._settings.mqtt_host,
            self._settings.mqtt_port,
            keepalive=60,
            clean_start=False,
            properties=props,
        )
        try:
            self.client.loop_forever(retry_first_connection=True)
        finally:
            self._stop.set()
            self._set_connected(False)

    def stop(self) -> None:
        self._stop.set()
        self.client.disconnect()
