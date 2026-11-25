"""Scan the local Digital Tailor project and build a source-accurate graph."""

from __future__ import annotations

import os
import posixpath
import time
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from app.core.config import Settings
from app.services.local_graph.models import (
    ExternalImport,
    GraphEdge,
    GraphNode,
    LanguageStat,
    LocalGraphResponse,
    ProjectSummary,
    SourceFileResponse,
    UnresolvedImport,
)
from app.services.local_graph.parser import (
    ParsedFile,
    language_for_extension,
    parse_source,
)

IMPORT_EXTENSIONS = (
    ".js",
    ".jsx",
    ".ts",
    ".tsx",
    ".mjs",
    ".cjs",
    ".css",
    ".scss",
    ".json",
    ".sql",
    ".md",
    ".html",
)


class LocalScanError(Exception):
    """Raised when the configured local project cannot be scanned."""


@dataclass(slots=True)
class ScannedFile:
    relative_path: str
    absolute_path: Path
    language: str
    size_bytes: int
    line_count: int
    text: str
    parsed: ParsedFile


def build_local_graph(settings: Settings) -> LocalGraphResponse:
    """Scan the configured local project and return its real source graph."""
    started = time.perf_counter()
    root = settings.local_project_root.resolve()
    if not root.is_dir():
        raise LocalScanError(f"Local project path is not a directory: {root}")

    files, warnings, truncated = _scan_files(root, settings)
    parsed_by_path = {file.relative_path: file for file in files}
    file_paths = set(parsed_by_path)

    nodes: list[GraphNode] = []
    edges: list[GraphEdge] = []
    edge_by_key: dict[tuple[str, str, str], GraphEdge] = {}
    unresolved: list[UnresolvedImport] = []
    external_counts: Counter[str] = Counter()

    project_name = _project_name(root)
    project_id = "project:root"
    nodes.append(
        GraphNode(
            id=project_id,
            kind="project",
            name=project_name,
            path=".",
            language=None,
            metadata={"root_path": str(root)},
        )
    )

    folder_paths: set[str] = set()
    for file in files:
        parts = file.relative_path.split("/")[:-1]
        for index in range(1, len(parts) + 1):
            folder_paths.add("/".join(parts[:index]))

    folder_children: Counter[str] = Counter()
    for folder_path in sorted(folder_paths, key=lambda item: (item.count("/"), item)):
        parent_path = folder_path.rsplit("/", 1)[0] if "/" in folder_path else None
        parent_id = f"folder:{parent_path}" if parent_path else project_id
        folder_id = f"folder:{folder_path}"
        nodes.append(
            GraphNode(
                id=folder_id,
                kind="folder",
                name=folder_path.rsplit("/", 1)[-1],
                path=folder_path,
                parent_id=parent_id,
            )
        )
        _add_edge(edges, edge_by_key, parent_id, folder_id, "contains")
        folder_children[parent_id] += 1

    for file in files:
        parent_path = posixpath.dirname(file.relative_path)
        parent_id = f"folder:{parent_path}" if parent_path else project_id
        file_id = _file_id(file.relative_path)
        nodes.append(
            GraphNode(
                id=file_id,
                kind="file",
                name=posixpath.basename(file.relative_path),
                path=file.relative_path,
                parent_id=parent_id,
                language=file.language,
                size_bytes=file.size_bytes,
                line_count=file.line_count,
                metadata={
                    "symbol_count": len(file.parsed.symbols),
                    "import_count": len(file.parsed.imports),
                    "parse_error": file.parsed.has_parse_error,
                },
            )
        )
        _add_edge(edges, edge_by_key, parent_id, file_id, "contains")
        folder_children[parent_id] += 1

    for node in nodes:
        if node.kind in {"project", "folder"}:
            node.metadata["child_count"] = folder_children.get(node.id, 0)

    symbol_ids: set[str] = set()
    symbol_counts: Counter[str] = Counter()
    for file in files:
        file_id = _file_id(file.relative_path)
        for symbol in file.parsed.symbols:
            symbol_id = _symbol_id(
                file.relative_path,
                symbol.name,
                symbol.kind,
                symbol.start_line,
                symbol.start_column,
                symbol_ids,
            )
            symbol_ids.add(symbol_id)
            symbol_counts[file_id] += 1
            metadata = {
                "exported": symbol.exported,
                "start_line": symbol.start_line,
                "start_column": symbol.start_column,
                "end_line": symbol.end_line,
                "end_column": symbol.end_column,
                **symbol.metadata,
            }
            nodes.append(
                GraphNode(
                    id=symbol_id,
                    kind="symbol",
                    name=symbol.name,
                    path=file.relative_path,
                    parent_id=file_id,
                    language=file.language,
                    symbol_kind=symbol.kind,  # type: ignore[arg-type]
                    start_line=symbol.start_line,
                    start_column=symbol.start_column,
                    end_line=symbol.end_line,
                    end_column=symbol.end_column,
                    signature=symbol.signature,
                    metadata=metadata,
                )
            )
            _add_edge(edges, edge_by_key, file_id, symbol_id, "defines")

    for node in nodes:
        if node.kind == "file":
            node.metadata["symbol_count"] = symbol_counts.get(node.id, 0)

    import_counts: Counter[str] = Counter()
    unresolved_counts: Counter[str] = Counter()
    for file in files:
        source_id = _file_id(file.relative_path)
        for import_ref in file.parsed.imports:
            specifier = import_ref.specifier.strip()
            if not specifier:
                continue
            if _is_relative_import(specifier):
                resolved = _resolve_import(file.relative_path, specifier, file_paths)
                if resolved is None:
                    unresolved.append(
                        UnresolvedImport(
                            source_path=file.relative_path,
                            specifier=specifier,
                            line=import_ref.line,
                            reason=(
                                "The relative target is outside the scanned project "
                                "or is not an included source file."
                            ),
                        )
                    )
                    unresolved_counts[source_id] += 1
                    continue
                import_counts[source_id] += 1
                target_id = _file_id(resolved)
                edge = _add_edge(
                    edges,
                    edge_by_key,
                    source_id,
                    target_id,
                    "imports",
                    metadata={"specifier": specifier, "line": import_ref.line},
                )
                edge.metadata["count"] = int(edge.metadata.get("count", 1)) + 1
            else:
                external_counts[_package_name(specifier)] += 1

    for node in nodes:
        if node.kind == "file":
            node.metadata["internal_import_count"] = import_counts.get(node.id, 0)
            node.metadata["unresolved_import_count"] = unresolved_counts.get(node.id, 0)

    language_counts: defaultdict[str, list[int]] = defaultdict(lambda: [0, 0, 0])
    total_bytes = 0
    total_lines = 0
    for file in files:
        total_bytes += file.size_bytes
        total_lines += file.line_count
        language_counts[file.language][0] += 1
        language_counts[file.language][1] += file.line_count
        language_counts[file.language][2] += file.size_bytes

    languages = [
        LanguageStat(
            language=language,
            file_count=counts[0],
            line_count=counts[1],
            byte_count=counts[2],
        )
        for language, counts in sorted(
            language_counts.items(),
            key=lambda item: (-item[1][0], item[0]),
        )
    ]

    external_imports = [
        ExternalImport(package=package, count=count)
        for package, count in sorted(external_counts.items(), key=lambda item: (-item[1], item[0]))
    ]

    duration_ms = int((time.perf_counter() - started) * 1000)
    file_count = len(files)
    folder_count = len(folder_paths)
    symbol_count = len(symbol_ids)
    project = ProjectSummary(
        name=project_name,
        root_path=str(root),
        scanned_at=datetime.now(UTC),
        duration_ms=duration_ms,
        file_count=file_count,
        folder_count=folder_count,
        symbol_count=symbol_count,
        node_count=len(nodes),
        edge_count=len(edges),
        total_bytes=total_bytes,
        total_lines=total_lines,
        truncated=truncated,
        warnings=warnings,
    )
    return LocalGraphResponse(
        project=project,
        nodes=nodes,
        edges=edges,
        languages=languages,
        unresolved_imports=unresolved,
        external_imports=external_imports,
    )


def read_project_file(settings: Settings, relative_path: str) -> SourceFileResponse:
    """Read one allowed local source file without allowing path traversal."""
    root = settings.local_project_root.resolve()
    if not root.is_dir():
        raise LocalScanError(f"Local project path is not a directory: {root}")

    normalized = relative_path.replace("\\", "/").strip()
    if not normalized or normalized.startswith("/") or "\x00" in normalized:
        raise LocalScanError("The requested file path is invalid.")
    requested = root / normalized
    if requested.is_symlink():
        raise LocalScanError("Symlinked source files are not exposed.")
    candidate = requested.resolve()
    try:
        candidate.relative_to(root)
    except ValueError as exc:
        raise LocalScanError("The requested file path is outside the project.") from exc
    if not candidate.is_file():
        raise FileNotFoundError(normalized)
    excluded_dirs, excluded_paths, excluded_files = _exclusion_sets(settings)
    relative_path = candidate.relative_to(root).as_posix()
    relative_lower = relative_path.lower()
    parts = relative_lower.split("/")
    if _is_excluded_path(relative_lower, excluded_paths):
        raise FileNotFoundError(normalized)
    if any(part in excluded_dirs or part.startswith(".") for part in parts[:-1]):
        raise FileNotFoundError(normalized)
    if parts[-1] in excluded_files or ".min." in parts[-1]:
        raise FileNotFoundError(normalized)

    allowed_extensions = _extension_set(settings)
    if candidate.suffix.lower() not in allowed_extensions:
        raise FileNotFoundError(normalized)

    try:
        size = candidate.stat().st_size
    except OSError as exc:
        raise FileNotFoundError(normalized) from exc
    if size > settings.local_scan_max_file_bytes:
        raise FileNotFoundError(normalized)
    try:
        data = candidate.read_bytes()
    except OSError as exc:
        raise FileNotFoundError(normalized) from exc
    text = data.decode("utf-8", "replace")
    return SourceFileResponse(
        path=relative_path,
        language=language_for_extension(candidate.suffix) or "Text",
        size_bytes=size,
        line_count=len(text.splitlines()),
        content=text,
        truncated=False,
    )


def _scan_files(root: Path, settings: Settings) -> tuple[list[ScannedFile], list[str], bool]:
    allowed_extensions = _extension_set(settings)
    excluded_dirs, excluded_paths, excluded_files = _exclusion_sets(settings)
    files: list[ScannedFile] = []
    warnings: list[str] = []
    truncated = False

    for current_root, dir_names, file_names in os.walk(root, topdown=True, followlinks=False):
        current_path = Path(current_root)
        current_relative = current_path.relative_to(root).as_posix()
        if current_relative == ".":
            current_relative = ""

        def include_directory(
            name: str,
            *,
            current_relative: str = current_relative,
            current_path: Path = current_path,
        ) -> bool:
            candidate = f"{current_relative}/{name}".lstrip("/").lower()
            return (
                name.lower() not in excluded_dirs
                and not name.startswith(".")
                and not (current_path / name).is_symlink()
                and not _is_excluded_path(candidate, excluded_paths)
            )

        dir_names[:] = sorted(name for name in dir_names if include_directory(name))
        file_names.sort()
        for file_name in file_names:
            absolute_path = Path(current_root) / file_name
            if absolute_path.is_symlink():
                _add_warning(
                    warnings,
                    f"Skipped symlink: {absolute_path.relative_to(root).as_posix()}",
                )
                continue
            if file_name.lower() in excluded_files or ".min." in file_name.lower():
                continue
            extension = absolute_path.suffix.lower()
            if extension not in allowed_extensions:
                continue
            try:
                size = absolute_path.stat().st_size
            except OSError as exc:
                _add_warning(
                    warnings,
                    f"Could not read {absolute_path.relative_to(root).as_posix()}: {exc}",
                )
                continue
            if size > settings.local_scan_max_file_bytes:
                _add_warning(
                    warnings,
                    (
                        f"Skipped large file: {absolute_path.relative_to(root).as_posix()} "
                        f"({size} bytes)"
                    ),
                )
                continue
            if len(files) >= settings.local_scan_max_files:
                truncated = True
                break
            try:
                data = absolute_path.read_bytes()
            except OSError as exc:
                _add_warning(
                    warnings,
                    f"Could not read {absolute_path.relative_to(root).as_posix()}: {exc}",
                )
                continue
            text = data.decode("utf-8", "replace")
            relative_path = absolute_path.relative_to(root).as_posix()
            files.append(
                ScannedFile(
                    relative_path=relative_path,
                    absolute_path=absolute_path,
                    language=language_for_extension(extension) or "Text",
                    size_bytes=len(data),
                    line_count=len(text.splitlines()),
                    text=text,
                    parsed=parse_source(absolute_path, data),
                )
            )
        if truncated:
            break

    if truncated:
        warnings.append(
            f"File limit of {settings.local_scan_max_files} reached; the graph is partial."
        )
    return files, warnings, truncated


def _add_edge(
    edges: list[GraphEdge],
    edge_by_key: dict[tuple[str, str, str], GraphEdge],
    source: str,
    target: str,
    kind: str,
    metadata: dict[str, object] | None = None,
) -> GraphEdge:
    key = (source, target, kind)
    existing = edge_by_key.get(key)
    if existing is not None:
        return existing
    edge = GraphEdge(
        id=f"{kind}:{source}->{target}",
        source=source,
        target=target,
        kind=kind,  # type: ignore[arg-type]
        metadata=metadata or {},
    )
    edges.append(edge)
    edge_by_key[key] = edge
    return edge


def _file_id(relative_path: str) -> str:
    return f"file:{relative_path}"


def _symbol_id(
    relative_path: str,
    name: str,
    kind: str,
    start_line: int,
    start_column: int,
    existing: set[str],
) -> str:
    base = f"symbol:{relative_path}:{start_line}:{start_column}:{kind}:{name}"
    if base not in existing:
        return base
    suffix = 2
    while f"{base}:{suffix}" in existing:
        suffix += 1
    return f"{base}:{suffix}"


def _extension_set(settings: Settings) -> set[str]:
    return {
        item.strip().lower() for item in settings.local_scan_extensions.split(",") if item.strip()
    }


def _exclusion_sets(settings: Settings) -> tuple[set[str], set[str], set[str]]:
    excluded_dirs = {
        item.strip().lower()
        for item in settings.local_scan_excluded_dirs.split(",")
        if item.strip()
    }
    excluded_paths = {
        item.strip().replace("\\", "/").strip("/").lower()
        for item in settings.local_scan_excluded_paths.split(",")
        if item.strip()
    }
    excluded_files = {
        item.strip().lower()
        for item in settings.local_scan_excluded_files.split(",")
        if item.strip()
    }
    return excluded_dirs, excluded_paths, excluded_files


def _is_relative_import(specifier: str) -> bool:
    return specifier.startswith("./") or specifier.startswith("../")


def _resolve_import(importer_path: str, specifier: str, file_paths: set[str]) -> str | None:
    clean_specifier = specifier.split("?", 1)[0].split("#", 1)[0]
    base = posixpath.normpath(posixpath.join(posixpath.dirname(importer_path), clean_specifier))
    if base.startswith("../") or base == "..":
        return None
    candidates = [base]
    if not posixpath.splitext(base)[1]:
        candidates.extend(f"{base}{extension}" for extension in IMPORT_EXTENSIONS)
        candidates.extend(f"{base}/index{extension}" for extension in IMPORT_EXTENSIONS)
    for candidate in candidates:
        if candidate in file_paths:
            return candidate
    return None


def _package_name(specifier: str) -> str:
    if specifier.startswith("node:"):
        return specifier
    if specifier.startswith("@"):
        parts = specifier.split("/")
        return "/".join(parts[:2]) if len(parts) >= 2 else specifier
    return specifier.split("/", 1)[0]


def _project_name(root: Path) -> str:
    if root.name.lower() in {"digital-tailor", "digital_tailor"}:
        return "Digital Tailor"
    return root.name


def _is_excluded_path(relative_path: str, excluded_paths: set[str]) -> bool:
    return any(
        relative_path == excluded or relative_path.startswith(f"{excluded}/")
        for excluded in excluded_paths
    )


def _add_warning(warnings: list[str], message: str) -> None:
    if len(warnings) < 25:
        warnings.append(message)
