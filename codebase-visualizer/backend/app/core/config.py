from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Runtime configuration.

    Only the backend-local `.env` file is read. The parent Digital Tailor
    application's environment is intentionally never loaded.
    """

    model_config = SettingsConfigDict(
        env_file=BACKEND_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "Codebase Visualizer API"
    app_version: str = "0.1.0"
    app_env: str = "development"
    api_host: str = "127.0.0.1"
    api_port: int = 8000
    frontend_origin: str = "http://localhost:5174"
    cors_origins: str = ""
    database_url: str = f"sqlite:///{(BACKEND_ROOT / 'data' / 'codebase_visualizer.db').as_posix()}"
    data_dir: Path = BACKEND_ROOT / "data"

    analysis_retention_hours: int = 168
    max_repo_bytes: int = 209_715_200
    max_files: int = 20_000
    max_analyzable_files: int = 5_000
    max_file_bytes: int = 2_097_152
    max_graph_nodes: int = 50_000
    max_graph_edges: int = 150_000
    clone_timeout_seconds: int = 180
    analysis_timeout_seconds: int = 900
    analysis_concurrency: int = 1
    git_bin: str = "git"
    log_level: str = "INFO"

    @field_validator("database_url", mode="after")
    @classmethod
    def resolve_relative_sqlite_url(cls, value: str) -> str:
        """Make relative SQLite paths independent of the launch directory."""
        if not value.startswith("sqlite:///") or value == "sqlite://":
            return value
        raw_path = value.removeprefix("sqlite:///")
        path = Path(raw_path)
        if not path.is_absolute():
            path = (BACKEND_ROOT / path).resolve()
        return f"sqlite:///{path.as_posix()}"

    @field_validator("data_dir", mode="after")
    @classmethod
    def resolve_data_dir(cls, value: Path) -> Path:
        if not value.is_absolute():
            value = (BACKEND_ROOT / value).resolve()
        return value

    @property
    def allowed_origins(self) -> list[str]:
        origins = [self.frontend_origin.strip()]
        origins.extend(origin.strip() for origin in self.cors_origins.split(",") if origin.strip())
        return sorted({origin for origin in origins if origin})

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
