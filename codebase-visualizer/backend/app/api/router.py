"""Top-level API router."""

from fastapi import APIRouter

from app.api.routes import codebase, health

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(codebase.router)
