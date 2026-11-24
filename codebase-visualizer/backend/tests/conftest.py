"""Shared pytest fixtures."""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db import models  # noqa: F401  (register metadata)
from app.db.base import Base
from app.main import create_app


def make_test_settings(tmp_path: Path) -> Settings:
    return Settings(
        app_env="test",
        log_level="WARNING",
        database_url=f"sqlite:///{(tmp_path / 'test.db').as_posix()}",
        data_dir=tmp_path / "data",
        frontend_origin="http://localhost:5174",
    )


@pytest.fixture()
def client(tmp_path: Path) -> Iterator[TestClient]:
    settings = make_test_settings(tmp_path)
    app = create_app(settings)
    Base.metadata.create_all(app.state.engine)

    with TestClient(app) as test_client:
        yield test_client

    app.state.engine.dispose()
