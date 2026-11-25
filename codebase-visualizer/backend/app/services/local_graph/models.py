"""API models for the local Digital Tailor source graph."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

NodeKind = Literal["project", "folder", "file", "symbol"]
SymbolKind = Literal["component", "function", "class", "type", "route", "table"]
EdgeKind = Literal["contains", "defines", "imports"]
Confidence = Literal["confirmed", "inferred"]


class GraphNode(BaseModel):
    """A real folder, source file, or parsed symbol from the local project."""

    id: str
    kind: NodeKind
    name: str
    path: str
    parent_id: str | None = None
    language: str | None = None
    symbol_kind: SymbolKind | None = None
    size_bytes: int | None = None
    line_count: int | None = None
    start_line: int | None = None
    start_column: int | None = None
    end_line: int | None = None
    end_column: int | None = None
    signature: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class GraphEdge(BaseModel):
    """A confirmed relationship between two graph nodes."""

    id: str
    source: str
    target: str
    kind: EdgeKind
    confidence: Confidence = "confirmed"
    metadata: dict[str, Any] = Field(default_factory=dict)


class UnresolvedImport(BaseModel):
    source_path: str
    specifier: str
    line: int
    reason: str


class ExternalImport(BaseModel):
    package: str
    count: int


class LanguageStat(BaseModel):
    language: str
    file_count: int
    line_count: int
    byte_count: int


class ProjectSummary(BaseModel):
    name: str
    root_path: str
    scanned_at: datetime
    duration_ms: int
    file_count: int
    folder_count: int
    symbol_count: int
    node_count: int
    edge_count: int
    total_bytes: int
    total_lines: int
    truncated: bool = False
    warnings: list[str] = Field(default_factory=list)


class LocalGraphResponse(BaseModel):
    project: ProjectSummary
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    languages: list[LanguageStat]
    unresolved_imports: list[UnresolvedImport]
    external_imports: list[ExternalImport]


class SourceFileResponse(BaseModel):
    path: str
    language: str
    size_bytes: int
    line_count: int
    content: str
    truncated: bool = False
