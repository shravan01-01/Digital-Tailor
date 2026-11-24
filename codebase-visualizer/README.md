# Codebase Visualizer

An isolated application that turns a public GitHub repository into an interactive,
source-accurate code graph — with hierarchical and feature-based views, a Monaco
source viewer, and exact navigation back to the analyzed commit.

> **Status: Phase 1 complete — inspection, isolation, and architecture only.**
> No frontend, backend, parser, database, or analysis code exists yet.
> The application is **not runnable** at this stage.
> Phase 2 starts only after approval.

---

## Why this folder exists

The existing Digital Tailor application lives at the repository root. This
application is deliberately separate:

- All new code, dependencies, configuration, environment variables, runtime data,
  documentation, and startup commands stay inside `codebase-visualizer/`.
- It does not import from, share a database with, reuse the ports of, or modify the
  existing Digital Tailor frontend or API.
- Existing root files are left untouched.
- The new application has its own npm package, Python virtual environment, env files,
  lockfiles, test suites, and data directory once Phase 2 begins.
- Cloned repositories are treated as untrusted input. The platform never executes
  repository scripts, package managers, builds, tests, or binaries.

---

## Product summary

The primary product is the graph workspace, not a generic admin dashboard.

1. Paste a public GitHub repository URL.
2. The backend validates and shallow-clones it with Git CLI.
3. Files are scanned, `.gitignore` is respected, and languages are detected.
4. Tree-sitter adapters produce a language-independent graph of files, folders,
   declarations, imports, control-flow blocks, API routes, database operations,
   configuration sections, and other meaningful code blocks.
5. Deterministic relationship analysis adds confirmed and inferred edges.
6. The React Flow workspace supports hierarchical and feature-based exploration.
7. Selecting a node opens its exact file range in Monaco and offers an
   "Open on GitHub" link pinned to the analyzed commit.

---

## Planned stack

| Layer | Choice | Notes |
|---|---|---|
| Frontend | React 19 + TypeScript + Vite 8 | Compatible with the existing Node/npm toolchain; no SSR needed for a graph workspace |
| Styling | Tailwind CSS 4 | Isolated design tokens; dark and light themes |
| Graph | `@xyflow/react` 13 | Custom nodes, edges, minimap, controls, lazy subgraphs |
| Layout | ELK in a Web Worker | Keeps large-layout work off the UI thread |
| Editor | Monaco via `@monaco-editor/react` 4 | Self-hosted, lazy-loaded, read-only source navigation |
| Icons | Lucide React | Consistent developer-tool iconography |
| Data fetching | TanStack Query | Server-state caching, polling, and invalidation |
| Backend | Python 3.14 + FastAPI + Pydantic v2 | Python 3.14.4 is available locally; `tree-sitter-language-pack` requires Python >= 3.11 |
| Parsing | Tree-sitter + `tree-sitter-language-pack` | Registry/adapter architecture; one parser pipeline for all languages |
| Git | Git CLI via `subprocess` (no shell) | Shallow public clones only in the initial phase |
| Metadata | SQLAlchemy 2 + PostgreSQL (production) | Local zero-infrastructure SQLite fallback is proposed; see the architecture report |
| Graph persistence | Versioned JSON graph + source snapshot | Initial graph persistence; metadata stays relational |
| Jobs | DB-backed worker process | No Redis/Celery in the MVP; add them only when measured load requires it |
| Testing | pytest, Vitest, Playwright | Unit, golden graph, integration, security, and E2E coverage |

Verified compatibility notes from the current environment:

- Node `24.16.0`, npm `11.13.0`, Git `2.54.0.windows.1`.
- Python `3.14.4` is installed and satisfies the parser package requirement.
- `@xyflow/react` 13 peers with React >= 18 (React 19 supported).
- `@monaco-editor/react` 4 peers with React 16.8–19.
- `tree-sitter-language-pack` covers all initial languages (JSX uses the
  JavaScript grammar; TSX uses the TSX grammar). Its parsers are fetched on first
  use, so the backend will **prefetch and pin all required grammars at install or
  deploy time**; analysis jobs must not download grammars at runtime.
- No Docker, `psql`, or `uv` is currently on `PATH`; this is why the local SQLite
  fallback is proposed instead of making PostgreSQL mandatory for Phase 2.

---

## Planned folder structure

```text
codebase-visualizer/
├── frontend/
│   ├── src/
│   │   ├── app/                  # router, providers, app shell
│   │   ├── components/
│   │   │   ├── layout/           # three-pane workspace, command bar, status bar
│   │   │   ├── graph/            # React Flow canvas, custom nodes, edges, controls
│   │   │   ├── explorer/         # repository tree, search, filters
│   │   │   ├── inspector/        # node details, relationships, metadata
│   │   │   ├── source/           # Monaco viewer and GitHub link
│   │   │   └── repository/       # URL form, analysis status, language stats
│   │   ├── features/
│   │   │   ├── analyses/         # analysis history and status polling
│   │   │   ├── graph/            # graph queries, view modes, expansion state
│   │   │   ├── source/           # source file queries and navigation
│   │   │   └── workspace/        # workspace composition and URL state
│   │   ├── lib/
│   │   │   ├── api/              # generated API types and client
│   │   │   ├── graph/            # adapters from IR to React Flow
│   │   │   ├── layout/           # ELK worker bridge
│   │   │   └── monaco/           # self-hosted Monaco setup
│   │   ├── types/                # shared/generated TypeScript types
│   │   ├── styles/               # Tailwind entry and semantic tokens
│   │   └── test/
│   ├── public/
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── .env.example
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── api/                  # FastAPI routers and dependencies
│   │   ├── core/                 # settings, logging, errors, security
│   │   ├── db/                   # SQLAlchemy models, session, migrations
│   │   ├── schemas/              # Pydantic API and graph IR models
│   │   ├── services/
│   │   │   ├── ingestion/        # URL validation, Git CLI clone, metadata
│   │   │   ├── scanning/         # filesystem inventory, .gitignore, limits
│   │   │   ├── parsing/          # registry, adapters, Tree-sitter queries
│   │   │   │   ├── languages/
│   │   │   │   └── queries/
│   │   │   ├── analysis/         # block selection, relationships, features, graph
│   │   │   ├── storage/          # JSON graph and source snapshot storage
│   │   │   └── jobs/             # queue claiming, worker lifecycle, cleanup
│   │   └── workers/              # analysis worker entry point
│   ├── tests/
│   │   ├── fixtures/             # synthetic repositories for parser tests only
│   │   ├── unit/
│   │   └── integration/
│   ├── pyproject.toml
│   └── .env.example
├── docs/
│   ├── ARCHITECTURE.md
│   └── PHASE-1-INSPECTION.md
├── .gitignore
└── README.md
```

---

## Planned local development (available in Phase 2)

> The commands below are the intended workflow. They do **not** work yet because
> the frontend and backend have not been scaffolded.

**Ports** (chosen to avoid the existing app):

- Existing Digital Tailor frontend: `5173`
- Existing Digital Tailor API: `3000`
- Codebase Visualizer frontend: `5174`
- Codebase Visualizer API: `8000`

**Backend**

```bash
cd codebase-visualizer/backend
python -m venv .venv
# Windows: .venv\Scripts\activate
source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

**Analysis worker**

```bash
cd codebase-visualizer/backend
python -m app.workers.analysis_worker
```

**Frontend**

```bash
cd codebase-visualizer/frontend
npm install
cp .env.example .env.local
npm run dev -- --port 5174
```

**Metadata store**

- Production/staging target: PostgreSQL with a dedicated database and user.
- Local development proposal: SQLite under `backend/data/` so Phase 2 can run
  without installing PostgreSQL or Docker.
- Graph JSON and source snapshots are file-backed in both modes.

---

## Documentation

- [`docs/PHASE-1-INSPECTION.md`](docs/PHASE-1-INSPECTION.md) — what exists in the
  current repository, how it starts, and the isolation constraints.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — system design, analysis pipeline,
  graph IR, storage, API, UI, security, performance, and testing plan.

---

## Phase status

| Phase | Status |
|---|---|
| 1. Existing project inspection and isolated folder | **Complete** |
| 2. Separate frontend and backend setup | Not started — awaiting approval |
| 3. Public GitHub repository ingestion | Not started |
| 4. Repository scanning and language detection | Not started |
| 5. Tree-sitter integration and syntax extraction | Not started |
| 6. Universal graph data model | Not started |
| 7. Interactive graph visualization | Not started |
| 8. Monaco integration and exact source navigation | Not started |
| 9. Relationship mapping and feature grouping | Not started |
| 10. Testing, performance, security, documentation | Not started |

No existing Digital Tailor file was modified, moved, renamed, or deleted as part
of Phase 1.
