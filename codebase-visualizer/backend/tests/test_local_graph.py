"""Tests for local project scanning and source graph construction."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.main import create_app
from app.services.local_graph import build_local_graph
from tests.conftest import make_test_settings


def _write(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")


def _make_project(tmp_path: Path) -> Path:
    project = tmp_path / "Digital-Tailor"
    _write(
        project / "src/App.jsx",
        "\n".join(
            [
                'import { Button } from "./components/Button.jsx";',
                'import { content } from "./data/content";',
                'import React from "react";',
                "",
                "export function App() {",
                "  return <Button label={content.title} />;",
                "}",
                "",
                "const helper = () => 1;",
            ]
        ),
    )
    _write(
        project / "src/components/Button.jsx",
        "export default function Button() {\n  return <button />;\n}\n",
    )
    _write(project / "src/data/content.js", 'export const content = { title: "Tailor" };\n')
    _write(
        project / "server/routes/users.js",
        "\n".join(
            [
                'import express from "express";',
                "const router = express.Router();",
                'router.get("/users", handler);',
                "function handler() { return []; }",
                "export default router;",
            ]
        ),
    )
    _write(
        project / "server/db/schema.sql",
        "CREATE TABLE IF NOT EXISTS users (\n  id INT PRIMARY KEY\n);\n",
    )
    _write(project / "server/data/db.json", '{"ignored": true}\n')
    _write(project / "node_modules/ignored.js", "export const ignored = true;\n")
    _write(project / "codebase-visualizer/ignored.js", "export const ignored = true;\n")
    _write(project / "dist/ignored.js", "export const ignored = true;\n")
    _write(project / "package-lock.json", "{}\n")
    _write(project / "README.md", "# Digital Tailor\n")
    return project


def test_local_graph_contains_real_files_symbols_routes_and_tables(tmp_path: Path) -> None:
    project = _make_project(tmp_path)
    settings = make_test_settings(tmp_path, local_project_root=project)

    graph = build_local_graph(settings)
    node_by_path = {node.path: node for node in graph.nodes if node.kind == "file"}
    symbol_names = {node.name for node in graph.nodes if node.kind == "symbol"}
    file_paths = {node.path for node in graph.nodes if node.kind == "file"}

    assert graph.project.name == "Digital Tailor"
    assert graph.project.root_path == str(project.resolve())
    assert "src/App.jsx" in file_paths
    assert "src/components/Button.jsx" in file_paths
    assert "src/data/content.js" in file_paths
    assert "server/routes/users.js" in file_paths
    assert "server/db/schema.sql" in file_paths
    assert "server/data/db.json" not in file_paths
    assert "node_modules/ignored.js" not in file_paths
    assert "codebase-visualizer/ignored.js" not in file_paths
    assert "dist/ignored.js" not in file_paths

    assert "App" in symbol_names
    assert "helper" in symbol_names
    assert "Button" in symbol_names
    assert "GET /users" in symbol_names
    assert "users" in symbol_names
    assert graph.project.symbol_count == 6

    app_file = node_by_path["src/App.jsx"]
    assert app_file.metadata["symbol_count"] == 2
    assert app_file.metadata["internal_import_count"] == 2
    assert graph.unresolved_imports == []
    assert {item.package for item in graph.external_imports} >= {"react", "express"}

    import_targets = {
        edge.target
        for edge in graph.edges
        if edge.kind == "imports" and edge.source == "file:src/App.jsx"
    }
    assert "file:src/components/Button.jsx" in import_targets
    assert "file:src/data/content.js" in import_targets

    component = next(
        node
        for node in graph.nodes
        if node.kind == "symbol" and node.name == "App" and node.symbol_kind == "component"
    )
    assert component.start_line == 5
    assert component.end_line == 7
    assert component.path == "src/App.jsx"


def test_local_graph_api_and_source_file_endpoint(tmp_path: Path) -> None:
    project = _make_project(tmp_path)
    settings = make_test_settings(tmp_path, local_project_root=project)
    app = create_app(settings)

    with TestClient(app) as client:
        graph_response = client.get("/api/codebase/graph")
        assert graph_response.status_code == 200, graph_response.text
        graph = graph_response.json()
        assert graph["project"]["name"] == "Digital Tailor"
        assert graph["project"]["file_count"] >= 6
        assert any(node["path"] == "src/App.jsx" for node in graph["nodes"])

        source_response = client.get("/api/codebase/file", params={"path": "src/App.jsx"})
        assert source_response.status_code == 200, source_response.text
        source = source_response.json()
        assert source["language"] == "JSX"
        assert "export function App" in source["content"]

        traversal = client.get("/api/codebase/file", params={"path": "../outside.js"})
        assert traversal.status_code == 400

        missing = client.get("/api/codebase/file", params={"path": "src/missing.js"})
        assert missing.status_code == 404

        for excluded_path in (
            "server/data/db.json",
            "node_modules/ignored.js",
            "codebase-visualizer/ignored.js",
            "dist/ignored.js",
            "package-lock.json",
        ):
            excluded = client.get("/api/codebase/file", params={"path": excluded_path})
            assert excluded.status_code == 404, excluded_path

        assert (
            client.get("/api/codebase/file", params={"path": "src/data/content.js"}).status_code
            == 200
        )


def test_source_endpoint_rejects_oversized_files(tmp_path: Path) -> None:
    project = _make_project(tmp_path)
    settings = make_test_settings(
        tmp_path,
        local_project_root=project,
        local_scan_max_file_bytes=20,
    )
    app = create_app(settings)

    with TestClient(app) as client:
        response = client.get("/api/codebase/file", params={"path": "src/App.jsx"})

    assert response.status_code == 404
