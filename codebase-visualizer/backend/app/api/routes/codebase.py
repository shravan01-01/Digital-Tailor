"""Local Digital Tailor source graph endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, Request, Response, status

from app.core.config import Settings
from app.services.local_graph import LocalScanError, build_local_graph, read_project_file
from app.services.local_graph.models import LocalGraphResponse, SourceFileResponse

router = APIRouter(prefix="/api/codebase", tags=["local codebase"])


@router.get("/graph", response_model=LocalGraphResponse)
def local_graph(request: Request, response: Response) -> LocalGraphResponse:
    """Parse the configured local project and return its real graph."""
    settings: Settings = request.app.state.settings
    response.headers["Cache-Control"] = "no-store"
    try:
        return build_local_graph(settings)
    except LocalScanError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": "LOCAL_PROJECT_UNAVAILABLE", "message": str(exc)},
        ) from exc
    except Exception as exc:  # pragma: no cover - defensive API boundary
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"code": "LOCAL_SCAN_FAILED", "message": str(exc)},
        ) from exc


@router.get("/file", response_model=SourceFileResponse)
def local_source_file(
    request: Request,
    response: Response,
    path: str = Query(..., min_length=1, max_length=500),
) -> SourceFileResponse:
    """Return one source file from the configured local project."""
    settings: Settings = request.app.state.settings
    response.headers["Cache-Control"] = "no-store"
    try:
        return read_project_file(settings, path)
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "SOURCE_FILE_NOT_FOUND", "message": "No matching source file exists."},
        ) from exc
    except LocalScanError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_SOURCE_PATH", "message": str(exc)},
        ) from exc
