"""Tests for configuration isolation and path handling."""

from __future__ import annotations

from app.core.config import BACKEND_ROOT, Settings


def test_relative_sqlite_url_is_resolved_inside_backend() -> None:
    settings = Settings(database_url="sqlite:///./data/example.db")

    assert settings.database_url.startswith("sqlite:///")
    assert "data/example.db" in settings.database_url.replace("\\", "/")


def test_relative_data_dir_is_resolved_inside_backend() -> None:
    settings = Settings(data_dir="./data")

    assert settings.data_dir.is_absolute()
    assert settings.data_dir == (BACKEND_ROOT / "data").resolve()


def test_allowed_origins_are_deduplicated() -> None:
    settings = Settings(
        frontend_origin="http://localhost:5174",
        cors_origins="http://localhost:5174, http://127.0.0.1:5174",
    )

    assert settings.allowed_origins == [
        "http://127.0.0.1:5174",
        "http://localhost:5174",
    ]
