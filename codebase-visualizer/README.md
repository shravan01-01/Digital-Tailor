# Digital Tailor · Code Atlas

A local-only, interactive 3D visualization of the actual Digital Tailor checkout.

The backend walks the checkout, parses supported source files with Tree-sitter, and
builds a real graph of folders, files, components, functions, classes, Express routes,
SQL tables, and internal imports. The frontend renders that graph in WebGL with
`3d-force-graph` and `three`.

**Nothing is cloned, downloaded, or executed.** There is no GitHub ingestion, no
repository URL form, no Git subprocess, no worker, and no database. The scanner reads
the local source text only.

---

## Verified scan

The current checkout was scanned directly from `D:\Digital-Tailor`:

| Metric | Value |
|---|---:|
| Files | 112 |
| Folders | 23 |
| Symbols | 198 |
| Nodes | 334 |
| Edges | 582 |
| Warnings | 0 |
| Scan time | ~500 ms |

Symbol breakdown: 66 components, 88 functions, 24 Express routes, 18 SQL tables, and
2 classes. These numbers come from the real scan, not fixtures. The visualizer folder
itself is excluded so the graph describes Digital Tailor, not the atlas UI.

---

## What the page shows

- **Source Explorer** — the real folder tree, searchable by file, symbol, route, or
  table, with language counts.
- **3D Source Graph** — orbitable/zoomable WebGL scene with project, folder, file,
  component, function, class, route, and table nodes. Internal imports are drawn as
  edges. Labels, symbols, and route/table layers can be toggled.
- **Inspector** — exact type, path, line/column range, size, imports, relationships,
  and a read-only source view with the symbol range highlighted.
- **Local status bar** — API health, node/edge counts, parsed symbol count, and the
  active API base URL.
- **No-WebGL fallback** — a readable graph summary is rendered instead of a blank
  canvas in environments without WebGL.

Selection is shareable through `?node=<node-id>`. The project node is selected by
default, and clicking empty space clears the selection.

---

## Quick start

### 1. Backend (port 8000)

```powershell
cd codebase-visualizer/backend
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

If the virtual environment already exists, only the install and start commands are
needed. The default target is the Digital Tailor checkout that contains this folder.

### 2. Frontend (port 5174)

```powershell
cd codebase-visualizer/frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open <http://localhost:5174>. Vite proxies `/api` and `/healthz` to
`http://127.0.0.1:8000`.

### 3. Verify

```powershell
Invoke-RestMethod http://127.0.0.1:8000/healthz
Invoke-RestMethod http://127.0.0.1:8000/api/codebase/graph
```

---

## API

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/healthz` | API status and whether the local checkout is available |
| `GET` | `/api` | Service metadata |
| `GET` | `/api/codebase/graph` | Scan the configured checkout and return the full graph |
| `GET` | `/api/codebase/file?path=...` | Read one allowed source file from the checkout |

The graph endpoint scans synchronously on each request. The UI's rescan button simply
refetches it. Responses are marked `Cache-Control: no-store`.

The file endpoint accepts relative paths only. It rejects traversal, absolute paths,
NUL bytes, symlinks, excluded paths, and extensions outside the configured allowlist.

---

## How the scan works

1. Walk the checkout deterministically without following symlinks.
2. Exclude `.git`, `node_modules`, `dist`, build/coverage/cache folders, virtualenvs,
   `codebase-visualizer`, `server/data`, `server/uploads`, and `package-lock.json`.
3. Keep supported extensions up to 2 MiB per file, with a 3,000-file safety cap.
4. Parse `.js`, `.jsx`, `.ts`, and `.tsx` with pinned Tree-sitter grammars
   (`tree-sitter-javascript`, `tree-sitter-typescript`).
5. Extract top-level components, functions, classes, imports, and Express route calls.
   Extract `CREATE TABLE` declarations from `.sql` files.
6. Resolve relative imports against the scanned file set. Unresolved relative imports
   are reported separately instead of becoming invented edges. External packages are
   aggregated by package name.
7. Build the project/folder/file/symbol hierarchy and return exact Tree-sitter source
   ranges (1-based lines, 0-based columns).

The parser is intentionally conservative: it is a source atlas, not a full call-graph
or type-inference engine. Dynamic imports, re-exports without a literal specifier, and
runtime route construction may not appear as edges.

---

## Tests and checks

Backend:

```powershell
cd codebase-visualizer/backend
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m ruff check app tests
.\.venv\Scripts\python.exe -m ruff format --check app tests
```

Frontend:

```powershell
cd codebase-visualizer/frontend
npm run typecheck
npm run lint
npm test
npm run build
```

The backend tests cover real graph construction from a temporary checkout, API
responses, source-file safety, configuration, health, and CORS. The frontend tests
cover local graph loading, inspector selection, source viewing, theme switching, and
the WebGL fallback.

---

## Layout

```text
codebase-visualizer/
├── backend/
│   ├── app/
│   │   ├── api/routes/codebase.py      # graph + source file endpoints
│   │   ├── api/routes/health.py        # health + service info
│   │   ├── core/config.py              # local root and scan settings
│   │   ├── services/local_graph/       # scanner, parser, API models
│   │   └── main.py                     # FastAPI app
│   ├── tests/
│   └── pyproject.toml
├── frontend/
│   ├── src/
│   │   ├── app/                        # providers + app tests
│   │   ├── components/atlas/           # 3D graph, explorer, inspector, header
│   │   ├── components/layout/          # shell, top bar, status bar
│   │   ├── features/codebase/          # graph API, types, tree helpers
│   │   └── features/health/            # health query
│   └── package.json
├── docs/
└── README.md
```

---

## Isolation and safety

- All visualizer code, dependencies, configuration, and runtime files live inside
  `codebase-visualizer/`. Root Digital Tailor files are not modified.
- Ports are isolated: frontend `5174`, API `8000`.
- The backend reads only `codebase-visualizer/backend/.env`; it does not load the root
  application's environment.
- The scanner is read-only. It does not import, execute, build, test, or install any
  project code.
- Source paths are resolved inside the configured checkout and checked against
  symlinks, traversal, exclusions, and the extension allowlist.
- No database, Alembic migration, queue, or background worker is required.
