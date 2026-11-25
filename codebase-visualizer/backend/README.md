# Digital Tailor Code Atlas — Backend

FastAPI backend that scans the local Digital Tailor checkout and returns a real source
graph. It is local-only: there is no GitHub ingestion, Git clone, worker, queue, or
database.

## Requirements

- Python 3.11+ (verified with Python 3.14.4)
- No Git CLI or database is needed by this backend

## Setup

Run from `codebase-visualizer/backend`:

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

If the generated Windows wrappers are blocked, use `python -m` invocations as shown.

Open:

- API docs: <http://localhost:8000/docs>
- Health: <http://localhost:8000/healthz>
- Service info: <http://localhost:8000/api>
- Graph: <http://localhost:8000/api/codebase/graph>

## Configuration

The backend reads only `codebase-visualizer/backend/.env`; the root Digital Tailor
environment is never loaded. The important settings are:

| Setting | Default | Purpose |
|---|---|---|
| `LOCAL_PROJECT_ROOT` | the checkout containing this folder | Directory to scan |
| `LOCAL_SCAN_EXTENSIONS` | JS/JSX/TS/TSX/CSS/HTML/JSON/SQL/MD | Files represented in the graph |
| `LOCAL_SCAN_EXCLUDED_DIRS` | `.git`, `node_modules`, `dist`, `codebase-visualizer`, … | Directories skipped entirely |
| `LOCAL_SCAN_EXCLUDED_PATHS` | `server/data,server/uploads` | Exact paths skipped |
| `LOCAL_SCAN_EXCLUDED_FILES` | `package-lock.json` | Filenames skipped |
| `LOCAL_SCAN_MAX_FILES` | `3000` | File-count safety cap |
| `LOCAL_SCAN_MAX_FILE_BYTES` | `2097152` | Per-file size cap |

Relative `LOCAL_PROJECT_ROOT` values resolve from the backend directory. The default
resolves to `D:\Digital-Tailor` on this machine.

## API

### `GET /healthz`

Returns API status and whether the configured local checkout exists. No database
fields are involved.

```json
{
  "status": "ok",
  "service": "Codebase Visualizer API",
  "version": "0.1.0",
  "environment": "development",
  "timestamp": "2026-11-25T10:27:48Z"
}
```

### `GET /api/codebase/graph`

Scans the configured checkout synchronously and returns:

- project summary and scan stats
- folder, file, and symbol nodes with exact ranges
- `contains`, `defines`, and `imports` edges
- language statistics
- external import counts
- unresolved relative imports

### `GET /api/codebase/file?path=src/App.jsx`

Returns the exact UTF-8 source text and metadata for one allowed file. Paths are
validated against traversal, absolute paths, symlinks, excluded paths, and the
extension allowlist.

## Scanner behavior

- Walks the checkout without following symlinks.
- Parses JavaScript, JSX, TypeScript, and TSX with pinned Tree-sitter grammars.
- Detects top-level components, functions, classes, imports, and Express routes.
- Detects SQL tables with `CREATE TABLE` matching.
- Resolves relative imports to scanned files; unresolved imports are reported, never
  fabricated.
- Keeps non-parsed supported files as file nodes without symbols.
- Stores Tree-sitter positions directly: 1-based lines, 0-based columns.

## Tests and checks

```powershell
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m ruff check app tests
.\.venv\Scripts\python.exe -m ruff format --check app tests
```

Tests build a temporary Digital Tailor-like checkout and verify real file/symbol/route/
table extraction, API responses, traversal rejection, exclusions, health, configuration,
and CORS. They do not clone or execute an external repository.

## Isolation

This backend uses its own virtual environment, package metadata, environment file, and
port `8000`. It does not modify, import, or execute the root Digital Tailor application.
