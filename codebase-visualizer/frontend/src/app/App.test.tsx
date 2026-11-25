import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { LocalGraphResponse, SourceFileResponse } from "../features/codebase/types";
import App from "./App";

const healthyResponse = {
  status: "ok",
  service: "Codebase Visualizer API",
  version: "0.1.0",
  environment: "test",
  timestamp: "2026-11-24T00:00:00Z",
};

const graphResponse: LocalGraphResponse = {
  project: {
    name: "Digital Tailor",
    root_path: "D:\\Digital-Tailor",
    scanned_at: "2026-11-24T00:00:00Z",
    duration_ms: 42,
    file_count: 1,
    folder_count: 1,
    symbol_count: 1,
    node_count: 4,
    edge_count: 3,
    total_bytes: 120,
    total_lines: 5,
    truncated: false,
    warnings: [],
  },
  nodes: [
    {
      id: "project:root",
      kind: "project",
      name: "Digital Tailor",
      path: ".",
      parent_id: null,
      language: null,
      symbol_kind: null,
      size_bytes: null,
      line_count: null,
      start_line: null,
      start_column: null,
      end_line: null,
      end_column: null,
      signature: null,
      metadata: { child_count: 1, root_path: "D:\\Digital-Tailor" },
    },
    {
      id: "folder:src",
      kind: "folder",
      name: "src",
      path: "src",
      parent_id: "project:root",
      language: null,
      symbol_kind: null,
      size_bytes: null,
      line_count: null,
      start_line: null,
      start_column: null,
      end_line: null,
      end_column: null,
      signature: null,
      metadata: { child_count: 1 },
    },
    {
      id: "file:src/App.jsx",
      kind: "file",
      name: "App.jsx",
      path: "src/App.jsx",
      parent_id: "folder:src",
      language: "JSX",
      symbol_kind: null,
      size_bytes: 120,
      line_count: 5,
      start_line: null,
      start_column: null,
      end_line: null,
      end_column: null,
      signature: null,
      metadata: { symbol_count: 1, internal_import_count: 1, parse_error: false },
    },
    {
      id: "symbol:src/App.jsx:3:1:component:App",
      kind: "symbol",
      name: "App",
      path: "src/App.jsx",
      parent_id: "file:src/App.jsx",
      language: "JSX",
      symbol_kind: "component",
      size_bytes: null,
      line_count: null,
      start_line: 3,
      start_column: 1,
      end_line: 5,
      end_column: 2,
      signature: "export function App() {",
      metadata: { exported: true, start_line: 3, end_line: 5 },
    },
  ],
  edges: [
    {
      id: "contains:project:root->folder:src",
      source: "project:root",
      target: "folder:src",
      kind: "contains",
      confidence: "confirmed",
      metadata: {},
    },
    {
      id: "contains:folder:src->file:src/App.jsx",
      source: "folder:src",
      target: "file:src/App.jsx",
      kind: "contains",
      confidence: "confirmed",
      metadata: {},
    },
    {
      id: "defines:file:src/App.jsx->symbol:src/App.jsx:3:1:component:App",
      source: "file:src/App.jsx",
      target: "symbol:src/App.jsx:3:1:component:App",
      kind: "defines",
      confidence: "confirmed",
      metadata: {},
    },
  ],
  languages: [{ language: "JSX", file_count: 1, line_count: 5, byte_count: 120 }],
  unresolved_imports: [],
  external_imports: [{ package: "react", count: 1 }],
};

const sourceResponse: SourceFileResponse = {
  path: "src/App.jsx",
  language: "JSX",
  size_bytes: 120,
  line_count: 5,
  content: "import React from 'react';\n\nexport function App() {\n  return <div />;\n}\n",
  truncated: false,
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function mockBackend() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    if (url.includes("/healthz")) {
      return jsonResponse(healthyResponse);
    }
    if (url.includes("/api/codebase/graph")) {
      return jsonResponse(graphResponse);
    }
    if (url.includes("/api/codebase/file")) {
      return jsonResponse(sourceResponse);
    }
    return jsonResponse({}, 404);
  });

  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("Digital Tailor 3D Code Atlas", () => {
  beforeEach(() => {
    document.documentElement.dataset.theme = "dark";
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("renders the local-only atlas and live backend status", async () => {
    mockBackend();
    render(<App />);

    expect(screen.getByText(/direct source parsing · no github · no cloning/i)).toBeInTheDocument();
    expect(screen.getByText(/local only/i)).toBeInTheDocument();
    expect(screen.getByText(/no clone/i)).toBeInTheDocument();
    expect(screen.getByText(/source explorer/i)).toBeInTheDocument();
    expect(screen.getByText(/3d source graph/i)).toBeInTheDocument();
    expect(screen.getByText(/inspector/i)).toBeInTheDocument();

    expect(await screen.findByTestId("graph-fallback")).toBeInTheDocument();
    expect(within(screen.getByTestId("graph-fallback")).getByText("4")).toBeInTheDocument();
    expect((await screen.findAllByText(/1 parsed symbols/i)).length).toBeGreaterThan(0);

    const status = await screen.findByRole("status");
    expect(await within(status).findByText(/api online/i)).toBeInTheDocument();
  });

  it("opens a parsed file and displays its real source", async () => {
    const fetchMock = mockBackend();
    render(<App />);

    const fileButton = await screen.findByRole("button", { name: /App\.jsx/i });
    fireEvent.click(fileButton);

    expect(await screen.findByText("src/App.jsx")).toBeInTheDocument();
    expect(screen.getAllByText("JSX").length).toBeGreaterThan(0);
    expect(screen.getByText(/internal imports/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Source$/i }));

    expect(await screen.findByText(/export function App/)).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/api/codebase/file?path=src%2FApp.jsx"),
        expect.anything(),
      );
    });
  });

  it("selects the project node by default and inspects the graph counts", async () => {
    mockBackend();
    render(<App />);

    expect(await screen.findByText(/child entries/i)).toBeInTheDocument();
    expect(screen.getAllByText("Digital Tailor").length).toBeGreaterThan(0);
    expect(screen.getByText("4 nodes")).toBeInTheDocument();
    expect(screen.getAllByText("3 edges").length).toBeGreaterThan(0);
    expect(new URLSearchParams(window.location.search).get("node")).toBe("project:root");
  });

  it("switches between dark and light themes", () => {
    mockBackend();
    render(<App />);

    const toggle = screen.getByRole("button", { name: /switch to light theme/i });
    fireEvent.click(toggle);

    expect(document.documentElement.dataset.theme).toBe("light");
    expect(screen.getByRole("button", { name: /switch to dark theme/i })).toBeInTheDocument();
  });
});
