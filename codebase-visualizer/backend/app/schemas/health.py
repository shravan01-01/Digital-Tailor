"""Pydantic schemas for system endpoints."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: str
    version: str
    environment: str
    database: Literal["ok", "unavailable"]
    schema_status: Literal["ok", "missing"]
    timestamp: datetime


class ServiceInfo(BaseModel):
    name: str
    version: str
    environment: str
    phase: str
    docs_url: str
