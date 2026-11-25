"""System health and service metadata endpoints."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Request

from app.schemas.health import HealthResponse, ServiceInfo

router = APIRouter(tags=["system"])


@router.get("/healthz", response_model=HealthResponse)
def healthz(request: Request) -> HealthResponse:
    settings = request.app.state.settings
    local_root_available = settings.local_project_root.is_dir()

    return HealthResponse(
        status="ok" if local_root_available else "degraded",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        timestamp=datetime.now(UTC),
    )


@router.get("/api", response_model=ServiceInfo)
def service_info(request: Request) -> ServiceInfo:
    settings = request.app.state.settings
    return ServiceInfo(
        name=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        phase="local Digital Tailor 3D code atlas",
        docs_url="/docs",
    )
