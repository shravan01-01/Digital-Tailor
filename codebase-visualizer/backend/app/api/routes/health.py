"""System health and service metadata endpoints."""

from __future__ import annotations

import logging
from datetime import UTC, datetime

from fastapi import APIRouter, Request, Response, status
from sqlalchemy import inspect, text
from sqlalchemy.exc import SQLAlchemyError

from app.schemas.health import HealthResponse, ServiceInfo

logger = logging.getLogger(__name__)

router = APIRouter(tags=["system"])


@router.get("/healthz", response_model=HealthResponse)
def healthz(request: Request, response: Response) -> HealthResponse:
    settings = request.app.state.settings
    engine = request.app.state.engine
    database_ok = True
    schema_ok = True

    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        schema_ok = inspect(engine).has_table("analyses")
    except SQLAlchemyError:
        database_ok = False
        schema_ok = False
        logger.warning("Health check could not reach the database", exc_info=True)

    if not database_ok:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return HealthResponse(
        status="ok" if database_ok and schema_ok else "degraded",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        database="ok" if database_ok else "unavailable",
        schema_status="ok" if schema_ok else "missing",
        timestamp=datetime.now(UTC),
    )


@router.get("/api", response_model=ServiceInfo)
def service_info(request: Request) -> ServiceInfo:
    settings = request.app.state.settings
    return ServiceInfo(
        name=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        phase="2 - frontend/backend foundation",
        docs_url="/docs",
    )
