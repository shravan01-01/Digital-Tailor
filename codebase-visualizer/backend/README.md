# Codebase Visualizer — Backend

FastAPI analysis backend for the isolated Codebase Visualizer application.

> **Phase 2 status:** the API foundation, configuration, database models,
> migration, health checks, and worker readiness probe are implemented.
> Repository ingestion, scanning, parsing, graph building, and analysis jobs are
> **not implemented yet**.

## Requirements

- Python 3.11+ (the current machine has Python 3.14.4)
- Git CLI (needed from Phase 3 onward)
- SQLite for local development, or PostgreSQL for production

## Local setup

Run these commands from `codebase-visualizer/backend`:

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -e ".[dev]"
Copy-Item .env.example .env
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Open:

- API docs: `http://localhost:8000/docs`
- Health: `http://localhost:8000/healthz`
- Service info: `http://localhost:8000/api`

The default `.env.example` uses SQLite under `backend/data/`. The database file
and graph/source storage are ignored by Git. To use PostgreSQL, install the
optional driver and set `DATABASE_URL`:

```powershell
pip install -e ".[dev,postgres]"
```

```text
DATABASE_URL=postgresql+psycopg://codebase_visualizer:change-me@localhost:5432/codebase_visualizer
```

## Worker readiness probe

Phase 2 has no analysis handlers yet. The worker entry point verifies the
database connection and exits cleanly:

```powershell
python -m app.workers.analysis_worker
```

It will be replaced by the durable analysis worker in Phase 3/4.

## Tests and checks

```powershell
pytest
ruff check app tests
```

## Database migrations

```powershell
alembic upgrade head
alembic current
alembic downgrade -1
```

The initial migration creates `analyses`, `analysis_files`, `analysis_events`,
and `analysis_jobs`.

## Isolation

This backend reads only `codebase-visualizer/backend/.env`; it never loads the
root Digital Tailor `.env`. It uses its own database and data directory and never
shares ports, uploads, or dependencies with the existing application.
