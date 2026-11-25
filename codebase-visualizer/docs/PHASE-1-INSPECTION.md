# Phase 1 — Existing Project Inspection (historical)

> **Historical context:** this document records the root Digital Tailor application
> before the visualizer was built. It is not the current visualizer architecture. The
> shipped application is local-only and is documented in
> [`ARCHITECTURE.md`](ARCHITECTURE.md) and the root [`README.md`](../README.md).

- **Inspected:** 2026-11-24
- **Repository root:** `D:\Digital-Tailor`
- **Branch:** `main`
- **HEAD:** `0330504dfb542ae1190e9f07131501d83ab7e2d6` (`corrected`, 2026-09-22)
- **Working tree before Phase 1:** clean
- **Runtime observed:** Node `24.16.0`, npm `11.13.0`, Python `3.10.11` and `3.14.4`,
  Git `2.54.0.windows.1`
- **Not installed / not on PATH:** Docker, `psql`, `uv`

This document records what exists so the new application can be built without
guessing, coupling to, or breaking the current Digital Tailor application.

---

## 1. Repository shape

The root is **not** a monorepo or npm workspace. It contains two independently
installed Node packages plus documentation and runtime data:

```text
D:\Digital-Tailor\
├── src/                     React + Vite frontend source
├── server/                  Express API, own package.json and node_modules
│   ├── src/
│   ├── db/                  MySQL migrations + seed SQL
│   ├── scripts/             migrate, seed, create-admin, smoke, debug
│   ├── data/                File-backed development database (db.json)
│   └── uploads/             Uploaded catalog images
├── public/                  favicon and hero video
├── dist/                    Existing frontend build output (ignored)
├── docs/                    Product, architecture, API, database, UI, security docs
├── index.html
├── package.json / package-lock.json
├── vite.config.js
├── eslint.config.js
├── .env.example
├── .gitignore
└── README.md
```

There is no root-level `server` start script, no workspace manifest, no CI
configuration, no Docker configuration, and no test suite.

---

## 2. Existing frontend

**Stack**

- React `19.2.7`, React DOM `19.2.7`
- React Router DOM `7.18.3`
- Vite `8.3.0` with `@vitejs/plugin-react` `6.0.3`
- Plain JavaScript/JSX — no TypeScript
- Plain CSS design system (`src/App.css` is ~46 KB, plus `src/index.css`)
- ESLint 10 with React Hooks and React Refresh plugins
- Package manager: **npm** (`package-lock.json` at the root)

**Structure**

```text
src/
├── api/          fetch client with CSRF handling and upload helper
├── auth/         AuthContext, useAuth hook, compatibility re-export
├── cart/         CartContext
├── components/   landing-page and UI components
├── data/         landing-page content
├── hooks/        copy-to-clipboard hook
├── pages/        Admin, Dashboard, Cart, Customize, Profile, Studio,
│                 Auth, Info, PageShell
├── utils/        clipboard utility
├── App.jsx       router and auth provider
├── main.jsx      root render and cart provider
├── landingpage.jsx
├── App.css
└── index.css
```

**Routes**

`/`, `/cart`, `/customize`, `/profile`, `/studio`, `/about`, `/contact`,
`/login`, `/register`, `/dashboard`, `/admin`, and a not-found route.

**Behavior**

- Landing page with hero video, offers, catalog browser, personalization CTA,
  ordering journey, about, visit-shop, and footer.
- Auth pages, session-backed auth context, protected customer/admin pages.
- Cart and checkout flow.
- Prompt Studio for text-only fashion prompt generation and prompt history.
- Customer dashboard, profile, measurements, orders, and appointments.
- Admin dashboard for catalog, offers, orders, customers, appointments, payment
  info, and uploads.

**Development behavior**

- Vite dev server defaults to port `5173`.
- `vite.config.js` proxies `/api` to `http://localhost:3000`.
- The API base is `/api` by default; production can override with `VITE_API_URL`.
- Build output goes to `dist/`.

---

## 3. Existing backend

**Stack**

- Node.js ESM, Express `4.21.2`
- MySQL `mysql2` `3.11.3`, plus a file-backed development store
- `express-session`, `helmet`, `cors`, `morgan`, `express-rate-limit`
- `zod` validation, `multer` uploads, `bcryptjs` password hashing
- Package manager: **npm** (`server/package-lock.json`)

**Startup**

- `server/src/server.js` runs migrations, creates the Express app, and listens.
- `npm run dev` in `server/` runs `node --watch src/server.js`.
- `npm start` runs `node src/server.js`.
- Default port: `3000`.
- Environment loading order:
  1. repository-root `.env`
  2. `server/.env` (overrides)
- `DB_DRIVER` defaults to `file`; set it to `mysql` to use MySQL.
- The file store persists to `server/data/db.json`.
- MySQL migrations and seed SQL live in `server/db/`.
- Uploads are stored under `server/uploads/`.

**API surface (mounted under `/api`)**

| Area | Main endpoints / behavior |
|---|---|
| Auth | CSRF token, register, login, logout, current user; session roles |
| Customers | Profile read/update |
| Measurements | CRUD for reusable measurement profiles |
| Garments | Catalog, categories, admin catalog/option management |
| Designs | Customer design CRUD and prompt generation |
| Prompts | Text-only prompt generation and history |
| Orders | Create/list/read, admin status updates, measurement confirmation, cancel |
| Payment | UPI/payment info read and admin update |
| Offers | Public offers; admin CRUD |
| Appointments | Create/list/status update |
| Uploads | Tailoring/catalog image upload, metadata, delete |
| Admin | Summary, customers, offers, orders, order references |

**Security already present**

- Server-side session auth and role checks.
- Double-submit CSRF protection for authenticated mutations.
- Global and auth/prompt rate limiting.
- Zod request validation.
- Helmet and restricted CORS.
- Parameterized MySQL queries.
- Upload type/size controls.
- Centralized error handling that avoids leaking stacks/SQL.

These patterns are useful prior art, but the new application does not reuse this
backend or its session/database configuration.

---

## 4. Existing persistence and data

- **Default development store:** `server/data/db.json` (~55 KB at inspection).
- **Production option:** MySQL 8 with migrations `001`–`008` and a seed file.
- **Uploads:** `server/uploads/YYYY/MM/<uuid>.<ext>`.
- Both `server/data/` and `server/uploads/` are ignored by Git.
- Root `.gitignore` also ignores `node_modules`, `dist`, `.env`, logs, and editor
  files.
- Root `.env.example` documents MySQL, session, upload, rate-limit, UPI, ChatGPT,
  and optional prompt-LLM variables. It contains no secrets.

---

## 5. How the existing application is started

The existing app is started as two processes:

```text
Terminal 1: cd server && npm install && npm run dev     # API on :3000
Terminal 2: npm install && npm run dev                  # Vite UI on :5173
```

For production, the root frontend is built with `npm run build` into `dist/`.
The Express API is started separately with `npm start`. There is no repository
configuration that serves `dist/` from Express, no reverse-proxy config, no
process manager, and no deployment pipeline. Production deployment would need
static hosting or a reverse proxy in front of both processes.

The existing `README.md` and `docs/TECH_SPEC.md` still describe a documentation-only
vanilla-JavaScript/MySQL project, but the actual working tree contains the React
and Express implementation described above. **The new application must follow the
code, not the stale status statements in those documents.**

---

## 6. Existing tooling gaps relevant to the new app

- No TypeScript in the existing frontend.
- No Tailwind CSS in the existing frontend.
- No React Flow, Monaco, Tree-sitter, FastAPI, PostgreSQL, Redis, or Celery.
- No automated tests, test script, CI, or Docker setup.
- No root workspace; nested dependencies are installed separately.
- No shared API type generation between frontend and backend.

None of these gaps block the new application because it is independent. They do
mean the new app must bring its own complete toolchain and documentation.

---

## 7. Isolation assessment

### Why `codebase-visualizer/` is safe

- Root Vite only builds the root `index.html` and `src/`; it does not traverse
  `codebase-visualizer/`.
- Root npm scripts and dependencies do not include nested packages or workspaces.
- Root ESLint rules target `src/**` and `server/**`; the new app will keep its own
  lint configuration and verify that root linting is unaffected.
- Root `.gitignore` patterns (`node_modules`, `dist`, `.env`) already apply to
  nested paths; the new app adds a stricter local `.gitignore` for Python caches,
  virtual environments, graph data, cloned repositories, and local databases.
- The existing app uses ports `5173` and `3000`; the new app will use `5174` and
  `8000`.
- The existing app uses MySQL or a file store; the new app will use a separate
  database name or a local SQLite file. No shared tables or credentials.
- The existing app's uploads and data directories are not reused.

### Boundary rules for all later phases

1. Never edit, move, rename, or delete an existing root file as part of this
   application.
2. Never import from `../src`, `../server`, or any root configuration.
3. Never read the root `.env` from the new application.
4. Never share a database, port, upload directory, or build output with the
   existing app.
5. Never install the new app's dependencies at the repository root.
6. Keep all generated analysis data and cloned repositories inside ignored
   directories under `codebase-visualizer/`.

---

## 8. Compatibility conclusions for the new app

| Need | Conclusion |
|---|---|
| Node tooling | Node 24 and npm 11 are sufficient for React 19, Vite 8, Tailwind 4, React Flow 13, and Monaco |
| React version | React Flow 13 peers with React >= 18; Monaco React supports React 19 |
| Python | Python 3.14.4 is installed; `tree-sitter-language-pack` 1.25.x requires Python >= 3.11 and publishes a Windows x64 abi3 wheel |
| Grammar coverage | The language pack includes all initial languages; JSX uses the JavaScript grammar and TSX uses the TSX grammar. Its parsers are downloaded on first use, so Phase 5 must prefetch and pin them before parsing is enabled |
| Git | Git 2.54 CLI is available for shallow clones |
| PostgreSQL | Not installed locally; proposed production target with a local SQLite fallback, pending approval |
| Redis/Celery | Not required for the MVP; a DB-backed worker is sufficient for a single-node analysis queue |
| Ports | `5174` (UI) and `8000` (API) avoid the existing `5173`/`3000` |
| Existing app impact | None; Phase 1 only added the `codebase-visualizer/` folder |

---

## 9. Files changed in Phase 1

Only new files were created:

```text
codebase-visualizer/.gitignore
codebase-visualizer/README.md
codebase-visualizer/backend/.env.example
codebase-visualizer/frontend/.env.example
codebase-visualizer/docs/ARCHITECTURE.md
codebase-visualizer/docs/PHASE-1-INSPECTION.md
```

No existing file was modified, overwritten, renamed, deleted, or reformatted.
No dependency was installed, added, upgraded, or removed.

## 10. Verification performed

- `git status --short --untracked-files=all` shows only the six new
  `codebase-visualizer/` files listed above.
- `git diff --stat` is empty: no tracked file changed.
- `git check-ignore` confirms the new `.env.example` files are trackable and will
  not be accidentally hidden by the root `.gitignore`.
- `npm run lint` at the repository root completed with **0 errors** and **4
  pre-existing warnings** in `src/pages/AdminPage.jsx` (unused eslint-disable
  directives). The new folder was not linted.
- The root build was intentionally not run because it would overwrite the existing
  (ignored) `dist/` output; the existing server was not started because Phase 1
  does not require runtime verification and must not mutate runtime data.
- No database, migration, upload, or `.env` file was touched.
