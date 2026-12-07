"""Entry point of the ingest service: ``python -m gemelo.ingest.main``."""

from __future__ import annotations

import logging
import signal
import sys

from gemelo.adapters.postgres import PostgresRepository, open_pool
from gemelo.ingest.subscriber import MqttIngest
from gemelo.migrate import migrate
from gemelo.settings import get_settings


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    settings = get_settings()
    if not settings.database_url:
        print("DATABASE_URL is required", file=sys.stderr)
        return 2
    if not settings.mqtt_host:
        print(
            "MQTT_HOST is required: create .env as described in README.md (section «Broker real»)",
            file=sys.stderr,
        )
        return 2
    migrate(settings.database_url)
    pool = open_pool(settings.database_url)
    ingest = MqttIngest(settings, PostgresRepository(pool))
    signal.signal(signal.SIGTERM, lambda *_: ingest.stop())
    logging.getLogger("gemelo.ingest").info(
        "Subscribing source=%s host=%s topic=%s client_id=%s",
        settings.source,
        settings.mqtt_host,
        settings.mqtt_topic,
        settings.client_id,
    )
    try:
        ingest.run_forever()
    finally:
        pool.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
