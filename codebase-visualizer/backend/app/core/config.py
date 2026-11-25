from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Runtime configuration for the local-only code atlas.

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

    # Local-only mode. The default target is the Digital Tailor checkout that
    # contains this isolated visualizer folder.
    local_project_root: Path = BACKEND_ROOT.parents[1]
    local_scan_extensions: str = ".js,.jsx,.ts,.tsx,.mjs,.cjs,.css,.scss,.html,.json,.sql,.md"
    local_scan_excluded_dirs: str = (
        ".git,node_modules,dist,build,coverage,.venv,venv,__pycache__,"
        "codebase-visualizer,tmp,.next,.cache"
    )
    local_scan_excluded_paths: str = "server/data,server/uploads"
    local_scan_excluded_files: str = "package-lock.json"
    local_scan_max_files: int = 3_000
    local_scan_max_file_bytes: int = 2_097_152

    log_level: str = "INFO"

    @field_validator("local_project_root", mode="after")
    @classmethod
    def resolve_local_project_root(cls, value: Path) -> Path:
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
