# Digital Tailor Code Atlas — Architecture

> **Current scope:** local-only 3D source visualization. The application parses the
> actual Digital Tailor checkout at `D:\Digital-Tailor`. It does not accept repository
> URLs, clone repositories, run a worker, use a database, or execute project code.

---

## 1. Goal and constraints

### Goal

Render the real structure of the Digital Tailor codebase as an interactive 3D graph:
folders, files, components, functions, classes, Express routes, SQL tables, and internal
imports, with exact source inspection.

### Non-negotiable rules

1. **Real parsed data only.** No mock nodes, invented relationships, or fabricated
   locations in the product. Test fixtures exist only in tests.
2. **Read-only analysis.** Source files are read as text. No project code is imported,
   executed, built, tested, or installed.
3. **No remote ingestion.** No GitHub URL form, clone, download, worker, queue, or
   database.
4. **Exact ranges.** Symbols retain Tree-sitter positions: 1-based lines and 0-based
   columns.
5. **Isolation.** All visualizer code, dependencies, configuration, and runtime files
   stay inside `codebase-visualizer/`. Root Digital Tailor files are untouched.
6. **Port isolation.** Frontend `5174`, API `8000`.

---

## 2. System context

```text
┌──────────────────────────────┐        ┌─────────────────────────────────┐
│ Browser                      │        │ FastAPI backend                 │
│                              │  GET   │                                 │
│ React + TypeScript           │◄──────►│ scanner → Tree-sitter parser    │
│ 3d-force-graph + three       │  JSON  │ → graph builder → source reader │
│ Explorer / Inspector         │        │                                 │
└──────────────────────────────┘        └────────────────┬────────────────┘
                                                         │ read-only
                                                         ▼
                                             ┌──────────────────────────┐
                                             │ D:\Digital-Tailor        │
                                             │ source checkout          │
                                             └──────────────────────────┘
```

The backend owns filesystem access. The browser receives relative paths and graph data,
not an unrestricted filesystem handle.

---

## 3. Backend

### 3.1 Modules

| Module | Responsibility |
|---|---|
| `app/main.py` | FastAPI app factory, CORS, lifespan logging |
| `app/api/router.py` | Mounts health and local codebase routes |
| `app/api/routes/health.py` | `/healthz` and `/api` |
| `app/api/routes/codebase.py` | `/api/codebase/graph` and `/api/codebase/file` |
| `app/core/config.py` | Backend-local settings and scan limits |
| `app/services/local_graph/scanner.py` | Walk, build hierarchy, resolve imports, read files |
| `app/services/local_graph/parser.py` | Tree-sitter extraction and SQL table detection |
| `app/services/local_graph/models.py` | Pydantic response models |

### 3.2 Scan flow

```text
GET /api/codebase/graph
  → validate local_project_root
  → walk files (sorted, no symlinks)
  → apply directory/path/file/extension/size exclusions
  → parse each supported file
  → create project + folder + file + symbol nodes
  → add contains / defines edges
  → resolve relative imports to file nodes
  → aggregate external packages
  → compute language and project stats
  → return LocalGraphResponse
```

The scan runs synchronously inside the request. It is intentionally simple and
observable: the UI's rescan button refetches the endpoint. The current checkout scan
takes roughly 500 ms.

### 3.3 Parsing

Pinned grammars:

- `tree-sitter-javascript` for `.js`, `.mjs`, `.cjs`, and `.jsx`
- `tree-sitter-typescript` for `.ts` and `.tsx`

Extracted symbols:

- top-level function declarations
- top-level classes
- arrow/function-expression variable declarations
- React components detected from naming, JSX, and file context
- Express route calls such as `router.get("/users", handler)`
- `CREATE TABLE` declarations in `.sql` files

Imports:

- static `import`/`export ... from` statements
- `require("...")` and dynamic `import("...")` calls
- relative imports resolved against the scanned file set, including extension and
  `/index` candidates
- external package names aggregated by package

Other supported extensions are represented as file nodes without symbol ranges.

### 3.4 Graph model

**Node kinds:** `project`, `folder`, `file`, `symbol`

**Symbol kinds:** `component`, `function`, `class`, `type`, `route`, `table`

**Edge kinds:** `contains`, `defines`, `imports`

Node fields include `id`, `kind`, `name`, `path`, `parent_id`, language, size, line
count, exact symbol range, signature, and metadata. Edge metadata may include the import
specifier and line number.

IDs are deterministic strings derived from paths, symbol names/kinds, and ranges. A
duplicate symbol at the same position receives a numeric suffix.

### 3.5 Source-file safety

`GET /api/codebase/file?path=...`:

1. Rejects empty paths, absolute paths, NUL bytes, and backslash-normalized traversal.
2. Rejects symlinked files.
3. Resolves the candidate and verifies it remains inside the configured checkout.
4. Rejects excluded paths.
5. Rejects extensions outside the allowlist.
6. Caps reads at `LOCAL_SCAN_MAX_FILE_BYTES` and reports truncation.

No file outside the checkout can be read through this endpoint.

### 3.6 Configuration

| Setting | Default |
|---|---|
| `LOCAL_PROJECT_ROOT` | checkout containing `codebase-visualizer/` |
| `LOCAL_SCAN_EXTENSIONS` | `.js,.jsx,.ts,.tsx,.mjs,.cjs,.css,.scss,.html,.json,.sql,.md` |
| `LOCAL_SCAN_EXCLUDED_DIRS` | `.git,node_modules,dist,build,coverage,.venv,venv,__pycache__,codebase-visualizer,tmp,.next,.cache` |
| `LOCAL_SCAN_EXCLUDED_PATHS` | `server/data,server/uploads` |
| `LOCAL_SCAN_EXCLUDED_FILES` | `package-lock.json` |
| `LOCAL_SCAN_MAX_FILES` | `3000` |
| `LOCAL_SCAN_MAX_FILE_BYTES` | `2097152` |

`codebase-visualizer` is excluded so the atlas describes Digital Tailor rather than its
own UI. `server/data` and `server/uploads` are excluded as exact paths; source
directories named `data` elsewhere (for example `src/data`) remain visible.

---

## 4. Frontend

### 4.1 Stack

| Concern | Choice |
|---|---|
| UI | React 19 + TypeScript + Vite 8 |
| Styling | Tailwind CSS 4 + semantic theme variables |
| Server state | TanStack Query |
| 3D scene | `3d-force-graph` + `three` |
| Icons | Lucide React |
| Tests | Vitest + React Testing Library |

### 4.2 Layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Top bar: title, local badge, API health, theme toggle               │
├─────────────────────────────────────────────────────────────────────┤
│ Atlas header: project, root path, scan stats, files/symbols/graph   │
├────────────────┬──────────────────────────────┬─────────────────────┤
│ Source         │ 3D Source Graph              │ Inspector           │
│ Explorer       │ orbit / zoom / click         │ details / source    │
│ tree + search  │ layers + legend + fit        │ relationships       │
├────────────────┴──────────────────────────────┴─────────────────────┤
│ Status bar: API state, local source, nodes/edges, parsed symbols    │
└─────────────────────────────────────────────────────────────────────┘
```

### 4.3 Data flow

- `AppShell` loads `/api/codebase/graph` through TanStack Query.
- Selection is held in React state and mirrored to `?node=<id>`.
- The project node is selected by default; a background click clears selection.
- Explorer, graph, and inspector share the same selected node ID.
- The inspector fetches `/api/codebase/file` only when the Source tab is opened for a
  file or symbol.
- Filters hide/show symbol and route/table layers, or toggle labels. Hidden nodes are
  excluded from the rendered graph without changing the underlying data.

### 4.4 3D graph

`CodeGraph` builds `3d-force-graph` data from the API response:

- nodes are colored by kind/symbol kind
- folder labels are rendered as sprites when labels are enabled
- imports use directed links; hierarchy links are structural
- camera focus follows the selected node
- fit-to-view is triggered by a signal counter
- the scene is resized with the panel

When WebGL is unavailable (for example jsdom tests or restricted browsers), the
component renders a readable fallback with node/edge counts and a message instead of
attempting to create a WebGL context.

### 4.5 Source inspector

The source view is read-only and line-numbered. For symbols, the exact start/end range
is highlighted. Content is capped for display and the response reports truncation.
There is no editor dependency and no write path.

---

## 5. API contracts

### `GET /healthz`

```json
{
  "status": "ok",
  "service": "Codebase Visualizer API",
  "version": "0.1.0",
  "environment": "development",
  "timestamp": "2026-11-25T10:27:48Z"
}
```

`status` is `degraded` when the configured checkout is missing. This is a local
readiness check, not a database check.

### `GET /api`

Service name, version, environment, phase, and docs URL.

### `GET /api/codebase/graph`

Returns `project`, `nodes`, `edges`, `languages`, `unresolved_imports`, and
`external_imports`. Responses use `Cache-Control: no-store`.

### `GET /api/codebase/file?path=...`

Returns `path`, `language`, `size_bytes`, `line_count`, `content`, and `truncated`.

---

## 6. Testing

### Backend

- temporary checkout with JSX, nested folders, internal imports, external imports,
  Express routes, SQL tables, excluded directories, and excluded data paths
- graph assertions for real files, symbols, routes, tables, ranges, and imports
- API assertions for graph and source endpoints
- traversal, missing file, and excluded path rejection
- health/config/CORS tests
- Ruff lint and format checks

### Frontend

- local graph load and live backend status
- WebGL fallback rendering
- project selection and URL persistence
- file selection, inspector metadata, and source viewing
- theme switching
- TypeScript, ESLint, Vitest, and production build checks

---

## 7. Performance and limits

- The current Digital Tailor checkout produces 334 nodes and 582 edges in about 500 ms.
- The scanner caps files at 3,000 and individual files at 2 MiB by default.
- The full graph is returned in one response for this codebase size. If the project
  grows substantially, server-side subgraph filtering would be the next step.
- The 3D scene uses WebGL; the fallback keeps the page usable without it.
- Graph and source responses are not cached so a rescan always reflects the checkout.

---

## 8. Deliberate limitations

- JavaScript/TypeScript symbol extraction is conservative, not a full type checker or
  call graph.
- Only top-level declarations and Express-style route calls are promoted; nested
  functions and arbitrary call sites are not graph nodes.
- Dynamic imports and computed route paths may not resolve.
- SQL extraction recognizes `CREATE TABLE`; it does not parse every SQL statement.
- CSS, HTML, JSON, Markdown, and SCSS are file nodes, not parsed symbol sources.
- The scanner excludes the visualizer folder, so it never visualizes itself.

---

## 9. Removed legacy scope

The earlier Phase 3 GitHub ingestion implementation (URL validation, Git clone,
snapshots, SQLAlchemy models, Alembic migrations, durable jobs, worker process, and
repository UI) has been removed. The current application has no path that clones a
remote repository or writes analysis snapshots.

---

## 10. Isolation checklist

- [x] All new code and dependencies live under `codebase-visualizer/`.
- [x] Root Digital Tailor files are not modified by the visualizer.
- [x] The backend reads only its own `.env`.
- [x] No shared database, queue, worker, or ports with the root app.
- [x] Frontend `5174`; API `8000`.
- [x] Source access is read-only and path-validated.
- [x] No project code is executed during scanning.
