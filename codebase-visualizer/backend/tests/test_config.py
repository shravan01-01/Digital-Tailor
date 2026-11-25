"""Tests for configuration isolation and path handling."""

from __future__ import annotations

from app.core.config import BACKEND_ROOT, Settings


def test_relative_local_project_root_is_resolved_inside_backend() -> None:
    settings = Settings(local_project_root="./some-project")

    assert settings.local_project_root.is_absolute()
    assert settings.local_project_root == (BACKEND_ROOT / "some-project").resolve()


def test_default_local_project_root_is_the_digital_tailor_checkout() -> None:
    settings = Settings()

    assert settings.local_project_root == BACKEND_ROOT.parents[1]


def test_allowed_origins_are_deduplicated() -> None:
    settings = Settings(
        frontend_origin="http://localhost:5174",
        cors_origins="http://localhost:5174, http://127.0.0.1:5174",
    )

    assert settings.allowed_origins == [
        "http://127.0.0.1:5174",
        "http://localhost:5174",
    ]
