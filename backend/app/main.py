from contextlib import asynccontextmanager
from collections.abc import AsyncIterator
from urllib.parse import parse_qsl
import asyncio
import json
import logging

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from starlette.middleware.base import RequestResponseEndpoint
from sqlalchemy.exc import DBAPIError, SQLAlchemyError

from app.core.config import settings
from app.core.database import SessionFactory, engine
from app.core.translation_response import localize_reference_response
from app.routers.auth import router as auth_router
from app.routers.audit_logs import router as audit_logs_router
from app.routers.assets import router as assets_router
from app.routers.asset_conflicts import router as asset_conflicts_router
from app.routers.data_migration import router as data_migration_router
from app.routers.repair_norms import router as repair_norms_router
from app.routers.asset_links import router as asset_links_router
from app.routers.analytics import router as analytics_router
from app.routers.parts_analytics import router as parts_analytics_router
from app.routers.stock import router as stock_router
from app.routers.dashboard import router as dashboard_router
from app.routers.asset_map import router as asset_map_router
from app.routers.assistant import router as assistant_router
from app.routers.gps import router as gps_router
from app.routers.health import router as health_router
from app.routers.gtk import router as gtk_router
from app.routers.mileage import router as mileage_router
from app.routers.maintenance import router as maintenance_router
from app.routers.localization import router as localization_router
from app.routers.asset_catalogs import router as asset_catalogs_router
from app.routers.ml import router as ml_router
from app.routers.nomenclature import router as nomenclature_router
from app.routers.references import router as references_router
from app.routers.realtime import router as realtime_router
from app.routers.tmc_documents import router as tmc_documents_router
from app.routers.users import router as users_router
from app.routers.permissions import router as permissions_router
from app.routers.scales import router as scales_router
from app.routers.wialon import router as wialon_router
from app.routers.wialon_pull import router as wialon_pull_router
from app.routers.work_orders import router as work_orders_router
from app.realtime import dispatch_database_events, listen_for_database_events
from app.services.wialon import run_periodic_wialon_sync
from app.services.gtk import run_periodic_gtk_sync
from app.services.gtk_gps import run_periodic_gtk_gps_sync
from app.models.audit_log import AuditLog
from app.services.audit_log import run_audit_retention
from app.services.maintenance_lifecycle import run_periodic_maintenance

logger = logging.getLogger(__name__)


def _create_gtk_sync_task() -> asyncio.Task[None] | None:
    if settings.gtk_sync_enabled and not settings.gtk_credentials_configured:
        logger.warning(
            "GTK synchronization is enabled but GTK_HOST, GTK_USER, or "
            "GTK_PASSWORD is missing; automatic synchronization is disabled"
        )
        return None
    if not settings.gtk_pull_enabled:
        return None
    return asyncio.create_task(run_periodic_gtk_sync())


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    listener_task = asyncio.create_task(listen_for_database_events())
    dispatcher_task = asyncio.create_task(dispatch_database_events())
    retention_task = asyncio.create_task(run_audit_retention())
    wialon_task = (
        asyncio.create_task(run_periodic_wialon_sync())
        if settings.wialon_pull_enabled
        else None
    )
    gtk_task = _create_gtk_sync_task()
    gtk_gps_task = asyncio.create_task(run_periodic_gtk_gps_sync()) if settings.gtk_gps_pull_enabled else None
    maintenance_task = (
        asyncio.create_task(run_periodic_maintenance())
        if settings.maintenance_job_enabled
        else None
    )
    try:
        yield
    finally:
        listener_task.cancel()
        dispatcher_task.cancel()
        tasks = [listener_task, dispatcher_task, retention_task]
        if wialon_task is not None:
            wialon_task.cancel()
            tasks.append(wialon_task)
        if gtk_task is not None:
            gtk_task.cancel()
            tasks.append(gtk_task)
        if gtk_gps_task is not None:
            gtk_gps_task.cancel()
            tasks.append(gtk_gps_task)
        if maintenance_task is not None:
            maintenance_task.cancel()
            tasks.append(maintenance_task)
        await asyncio.gather(*tasks, return_exceptions=True)
        await engine.dispose()


def _sqlstate(error: BaseException | None) -> str | None:
    """SQLSTATE of a driver error, looking through SQLAlchemy's adapter wrapper (`orig` / `__cause__`)."""
    seen: set[int] = set()
    while error is not None and id(error) not in seen:
        seen.add(id(error))
        code = getattr(error, "sqlstate", None) or getattr(error, "pgcode", None)
        if code:
            return str(code)
        error = getattr(error, "orig", None) or error.__cause__
    return None


def database_error_response(request: Request, exc: DBAPIError) -> Response:
    """A value PostgreSQL cannot store (SQLSTATE class 22: a NUL character, an out-of-range number...) is the
    caller's mistake (422). Everything else stays what it was: a logged 500."""
    code = _sqlstate(exc)
    if code is not None and code.startswith("22"):
        return JSONResponse(
            status_code=422,
            content={"detail": "The request contains characters or values the database cannot store"},
        )
    logger.exception("Unhandled database error on %s %s", request.method, request.url.path, exc_info=exc)
    return PlainTextResponse("Internal Server Error", status_code=500)


app = FastAPI(
    title="НейроТОиР API",
    version="1.0.0",
    docs_url="/docs" if settings.api_docs_enabled else None,
    redoc_url="/redoc" if settings.api_docs_enabled else None,
    openapi_url="/openapi.json" if settings.api_docs_enabled else None,
    lifespan=lifespan,
)
app.add_exception_handler(DBAPIError, database_error_response)


async def _record_untracked_mutation(request: Request, response: Response) -> None:
    path = request.scope.get("path", "")
    method = request.method.upper()
    if (
        not path.startswith("/api/v1/")
        or path.startswith("/api/v1/audit-logs")
        or path.startswith("/api/v1/auth/")
        or path == "/api/v1/scales/ingest"  # the collector's own feed (every minute); its data is the record, not an audit event
        or path in ("/api/v1/assistant/command", "/api/v1/assistant/transcribe")  # questions are logged in assistant_queries; a confirmed write is audited by its own service
        or method not in {"POST", "PUT", "PATCH", "DELETE"}
        or response.status_code >= 400
        or getattr(request.state, "audit_model_changes", False)
    ):
        return

    action_by_method = {
        "POST": "create",
        "PUT": "update",
        "PATCH": "update",
        "DELETE": "delete",
    }
    actor_id = getattr(request.state, "audit_actor_id", None)
    actor_type = getattr(
        request.state,
        "audit_actor_type",
        "system" if "/gtk/" in path or "/wialon/" in path else "anonymous",
    )
    route_parts = path.strip("/").split("/")
    module = route_parts[2] if len(route_parts) > 2 else "api"
    async with SessionFactory() as session:
        session.add(
            AuditLog(
                action=action_by_method[method],
                actor_type=actor_type,
                actor_user_id=actor_id,
                actor_name=getattr(request.state, "audit_actor_name", None),
                module=module,
                route=path,
                object_type=module,
                details={"status_code": response.status_code},
            )
        )
        await session.commit()


@app.middleware("http")
async def redact_wialon_query_token(
    request: Request, call_next: RequestResponseEndpoint
) -> Response:
    if request.scope.get("path") == "/api/v1/wialon/input":
        query_string = request.scope.get("query_string", b"").decode("latin-1")
        pairs = parse_qsl(query_string, keep_blank_values=True)
        tokens = [value for key, value in pairs if key.lower() == "token" and value]
        request.scope.setdefault("state", {}).update(
            {
                "wialon_query_tokens": tokens,
                "wialon_query_pairs": pairs,
                "wialon_query_size": len(request.scope.get("query_string", b"")),
            }
        )
        request.scope["query_string"] = b""
    response = await call_next(request)
    try:
        await _record_untracked_mutation(request, response)
    except SQLAlchemyError as exc:
        logger.error("Could not write fallback audit event (%s)", type(exc).__name__)
        return JSONResponse(
            status_code=500,
            content={
                "detail": (
                    "Действие могло быть выполнено, но запись в журнал не удалась. "
                    "Проверьте состояние данных."
                )
            },
        )
    path = request.scope.get("path", "")
    localization_paths = (
        "/api/v1/sections",
        "/api/v1/departments",
        "/api/v1/work-types",
        "/api/v1/work-subtasks",
        "/api/v1/nomenclature",
        "/api/v1/fixed-assets",
        "/api/v1/work-orders",
        "/api/v1/tmc-documents",
        "/api/v1/reports",
        "/api/v1/analytics",
        "/api/v1/dashboard",
    )
    if (
        response.status_code < 300
        and any(path == prefix or path.startswith(prefix + "/") for prefix in localization_paths)
        and response.headers.get("content-type", "").startswith("application/json")
    ):
        original_body = b"".join([chunk async for chunk in response.body_iterator])
        try:
            payload = json.loads(original_body)
            async with SessionFactory() as session:
                payload = await localize_reference_response(
                    session,
                    path=path.removeprefix("/api/v1"),
                    locale="ru",
                    payload=payload,
                )
            headers = dict(response.headers)
            headers.pop("content-length", None)
            headers.pop("content-encoding", None)
            return Response(
                content=json.dumps(payload, ensure_ascii=False, default=str),
                status_code=response.status_code,
                headers=headers,
                media_type="application/json",
            )
        except Exception as exc:
            logger.warning(
                "Localization response enrichment failed (%s)",
                type(exc).__name__,
            )
            headers = dict(response.headers)
            headers.pop("content-length", None)
            headers.pop("content-encoding", None)
            return Response(
                content=original_body,
                status_code=response.status_code,
                headers=headers,
                media_type=response.headers.get("content-type", "application/json"),
            )
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(auth_router, prefix="/api/v1")
app.include_router(audit_logs_router, prefix="/api/v1")
app.include_router(users_router, prefix="/api/v1")
app.include_router(permissions_router, prefix="/api/v1")
app.include_router(references_router, prefix="/api/v1")
app.include_router(nomenclature_router, prefix="/api/v1")
app.include_router(assets_router, prefix="/api/v1")
app.include_router(asset_conflicts_router, prefix="/api/v1")
app.include_router(data_migration_router, prefix="/api/v1")
app.include_router(repair_norms_router, prefix="/api/v1")
app.include_router(asset_links_router, prefix="/api/v1")
app.include_router(wialon_router, prefix="/api/v1")
app.include_router(wialon_pull_router, prefix="/api/v1")
app.include_router(gtk_router, prefix="/api/v1")
app.include_router(mileage_router, prefix="/api/v1")
app.include_router(work_orders_router, prefix="/api/v1")
app.include_router(maintenance_router, prefix="/api/v1")
app.include_router(asset_map_router, prefix="/api/v1")
app.include_router(gps_router, prefix="/api/v1")
app.include_router(assistant_router, prefix="/api/v1")
app.include_router(scales_router, prefix="/api/v1")
app.include_router(localization_router, prefix="/api/v1")
app.include_router(asset_catalogs_router, prefix="/api/v1")
app.include_router(ml_router, prefix="/api/v1")
app.include_router(parts_analytics_router, prefix="/api/v1")  # before analytics_router: /analytics/{block} would swallow these paths
app.include_router(stock_router, prefix="/api/v1")
app.include_router(analytics_router, prefix="/api/v1")
app.include_router(tmc_documents_router, prefix="/api/v1")
app.include_router(dashboard_router, prefix="/api/v1")
app.include_router(realtime_router)
