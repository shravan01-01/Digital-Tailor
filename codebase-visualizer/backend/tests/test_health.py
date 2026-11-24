"""Tests for the system endpoints."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.main import create_app
from tests.conftest import make_test_settings


def test_health_reports_ok_with_migrated_schema(client: TestClient) -> None:
    response = client.get("/healthz")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"
    assert body["schema_status"] == "ok"
    assert body["environment"] == "test"
    assert body["service"] == "Codebase Visualizer API"


def test_health_reports_missing_schema_without_migration(tmp_path: Path) -> None:
    app = create_app(make_test_settings(tmp_path))

    with TestClient(app) as test_client:
        response = test_client.get("/healthz")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "degraded"
    assert body["database"] == "ok"
    assert body["schema_status"] == "missing"


def test_service_info(client: TestClient) -> None:
    response = client.get("/api")

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Codebase Visualizer API"
    assert body["phase"].startswith("2")
    assert body["docs_url"] == "/docs"


def test_cors_allows_the_isolated_frontend(client: TestClient) -> None:
    response = client.options(
        "/api",
        headers={
            "Origin": "http://localhost:5174",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5174"


def test_cors_rejects_an_unconfigured_origin(client: TestClient) -> None:
    response = client.options(
        "/api",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.headers.get("access-control-allow-origin") is None
