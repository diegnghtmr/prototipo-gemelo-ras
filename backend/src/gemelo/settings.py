"""Runtime configuration, read from environment variables.

See README.md, section «Variables de entorno».
"""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = ""
    mqtt_host: str = ""
    mqtt_port: int = 1883
    mqtt_topic: str = "ES/+/+/MED/LECTURA"
    mqtt_client_id: str = ""
    mqtt_username: str = ""
    mqtt_password: str = ""
    mqtt_tls: bool = False
    source: Literal["broker", "prueba"] = "broker"
    cors_origins: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173",
        description="Comma separated list of allowed browser origins (Vite dev server).",
    )
    heartbeat_seconds: float = 30.0
    ws_poll_seconds: float = 1.0

    @property
    def client_id(self) -> str:
        return self.mqtt_client_id or f"gemelo-ras-ingest-{self.source}"

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
