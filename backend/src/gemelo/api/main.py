"""FastAPI app. Start with: ``uvicorn gemelo.api.main:app --host 0.0.0.0 --port 8000``."""

from __future__ import annotations

import asyncio
import contextlib
import logging
from collections.abc import AsyncIterator
from dataclasses import asdict
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from gemelo.api import schemas
from gemelo.domain.buckets import parse_bucket
from gemelo.domain.models import SOURCES, Reading
from gemelo.ports.repository import Repository
from gemelo.settings import Settings, get_settings

log = logging.getLogger("gemelo.api")

SourceParam = Literal["broker", "prueba"]
STALE_AFTER_HEARTBEATS = 3


def _reading_out(r: Reading) -> schemas.ReadingOut:
    return schemas.ReadingOut(
        station_key=r.station_key,
        variable=r.variable,
        value=r.value,
        unit=r.unit,
        time=r.time,
        source=r.source,
        received_at=r.received_at,
        raw_message_id=r.raw_message_id,
    )


class Broadcaster:
    """Pushes new readings to WebSocket clients by polling the repository."""

    def __init__(self) -> None:
        self._clients: dict[WebSocket, str | None] = {}

    def add(self, ws: WebSocket, source: str | None) -> None:
        self._clients[ws] = source

    def remove(self, ws: WebSocket) -> None:
        self._clients.pop(ws, None)

    async def publish(self, reading: Reading) -> None:
        message = {"type": "reading", "data": _reading_out(reading).model_dump(mode="json")}
        for ws, source in list(self._clients.items()):
            if source not in (None, reading.source):
                continue
            try:
                await ws.send_json(message)
            except Exception:
                self.remove(ws)

    async def run(self, repo: Repository, interval: float) -> None:
        cursor = await asyncio.to_thread(repo.max_raw_id)
        while True:
            await asyncio.sleep(interval)
            try:
                rows = await asyncio.to_thread(repo.readings_after, cursor, 500)
            except Exception:
                log.exception("Polling for new readings failed")
                continue
            for reading in rows:
                cursor = max(cursor, reading.raw_message_id or 0)
                await self.publish(reading)


def build_router(repo_getter, settings: Settings, broadcaster: Broadcaster):
    router = APIRouter()

    @router.get("/health", response_model=schemas.Health)
    def health() -> schemas.Health:
        repo: Repository = repo_getter()
        db = repo.ping()
        statuses, last = {}, {}
        if db:
            try:
                statuses, last = repo.source_statuses(), repo.last_message_at()
            except Exception:
                log.exception("health query failed")
                db = False
        now = datetime.now(UTC)
        limit = timedelta(seconds=settings.heartbeat_seconds * STALE_AFTER_HEARTBEATS)
        sources = {}
        for source in SOURCES:
            st = statuses.get(source)
            fresh = st is not None and now - st.updated_at <= limit
            sources[source] = schemas.SourceHealth(
                connected=bool(st and st.connected and fresh), last_message_at=last.get(source)
            )
        return schemas.Health(status="ok" if db else "degraded", db=db, sources=sources)

    @router.get("/variables", response_model=list[schemas.VariableOut])
    def variables():
        return [
            schemas.VariableOut(key=v.key, name=v.name, unit=v.unit, known=v.known)
            for v in repo_getter().list_variables()
        ]

    @router.get("/stations", response_model=list[schemas.StationOut])
    def stations(source: SourceParam | None = None):
        return [schemas.StationOut(**asdict(s)) for s in repo_getter().list_stations(source)]

    @router.get("/readings/latest", response_model=list[schemas.ReadingOut])
    def latest(source: SourceParam | None = None, station: str | None = None):
        return [_reading_out(r) for r in repo_getter().latest_readings(source, station)]

    @router.get("/readings", response_model=schemas.SeriesOut)
    def readings(
        station: str,
        variable: str,
        source: SourceParam | None = None,
        from_: Annotated[datetime | None, Query(alias="from")] = None,
        to: datetime | None = None,
        bucket: str | None = None,
    ):
        try:
            step = parse_bucket(bucket) if bucket else None
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        repo = repo_getter()
        points = repo.series(source, station, variable, from_, to, step)
        unit = next((v.unit for v in repo.list_variables() if v.key == variable), None)
        return schemas.SeriesOut(
            variable=variable,
            unit=unit,
            points=[schemas.Point(time=t, value=v) for t, v in points],
        )

    @router.get("/messages", response_model=list[schemas.MessageOut])
    def messages(
        source: SourceParam | None = None,
        status: Literal["valid", "quarantine"] | None = None,
        limit: Annotated[int, Query(ge=1, le=1000)] = 100,
    ):
        return [
            schemas.MessageOut(**asdict(m))
            for m in repo_getter().list_messages(source, status, limit)
        ]

    @router.get("/messages/{message_id}", response_model=schemas.MessageOut)
    def message(message_id: int):
        found = repo_getter().get_message(message_id)
        if found is None:
            raise HTTPException(status_code=404, detail="Message not found")
        return schemas.MessageOut(**asdict(found))

    @router.get("/summary", response_model=schemas.SummaryOut)
    def summary(source: SourceParam):
        return schemas.SummaryOut(source=source, **asdict(repo_getter().ingest_summary(source)))

    async def ws_endpoint(websocket: WebSocket, source: str | None = None) -> None:
        if source is not None and source not in SOURCES:
            await websocket.close(code=1008)
            return
        await websocket.accept()
        broadcaster.add(websocket, source)
        try:
            while True:
                await websocket.receive_text()  # keeps the connection; ignores client text
        except WebSocketDisconnect:
            pass
        finally:
            broadcaster.remove(websocket)

    return router, ws_endpoint


def create_app(repo: Repository | None = None, settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    holder: dict[str, Repository] = {}
    if repo is not None:
        holder["repo"] = repo

    def repo_getter() -> Repository:
        try:
            return holder["repo"]
        except KeyError:
            raise HTTPException(status_code=503, detail="Database not ready") from None

    broadcaster = Broadcaster()

    @contextlib.asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        pool = None
        if "repo" not in holder:
            from gemelo.adapters.postgres import PostgresRepository, open_pool
            from gemelo.migrate import migrate

            if not settings.database_url:
                raise RuntimeError("DATABASE_URL is required")
            await asyncio.to_thread(migrate, settings.database_url)
            pool = await asyncio.to_thread(open_pool, settings.database_url)
            holder["repo"] = PostgresRepository(pool)
        task = asyncio.create_task(broadcaster.run(holder["repo"], settings.ws_poll_seconds))
        try:
            yield
        finally:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task
            if pool is not None:
                pool.close()

    app = FastAPI(title="Gemelo digital RAS - prototipo etapa cero", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware, allow_origins=settings.cors_list, allow_methods=["GET"], allow_headers=["*"]
    )
    router, ws_endpoint = build_router(repo_getter, settings, broadcaster)
    app.include_router(router, prefix="/api")
    app.add_api_websocket_route("/api/ws", ws_endpoint)
    app.add_api_websocket_route("/ws", ws_endpoint)  # alias for proxies that strip /api
    return app


app = create_app()
