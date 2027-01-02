# APIFlow Studio

> **Design. Connect. Execute. Manage.**  
> A visual API development and integration platform powered by Node.js, React, and PostgreSQL.

APIFlow Studio lets developers design APIs on a visual canvas by dragging reusable nodes
(HTTP Input, PostgreSQL, HTTP Request, Transform, IF/ELSE, HTTP Response), connect them,
run them against external databases and APIs, and publish them as live REST endpoints —
**without writing backend code**.

---

## 🔗 Live Demo

- **App:** https://apiflow-web-khanyisa-mdze-dev.apps.rm1.0a51.p1.openshiftapps.com
- **Management API Docs (Swagger):** https://apiflow-web-khanyisa-mdze-dev.apps.rm1.0a51.p1.openshiftapps.com/api/docs
- **Demo admin account:** `khanyi@apiflow.local` / `Admin@12345`

> The app is running on OpenShift (Red Hat sandbox), backed by Neon PostgreSQL,
> built by Jenkins and stored in Quay.io.

---

## ✨ Features

### Visual Workflow Builder
- Drag-and-drop canvas built on **React Flow**
- 6 reusable node types grouped by category:
  - **API / HTTP** — HTTP Input, HTTP Request, HTTP Response
  - **Database** — PostgreSQL (via encrypted external connections)
  - **Data** — Transform (JSON mapping with `{{template}}` expressions)
  - **Logic** — IF / ELSE (dual-handle branching)
- Editable node properties, live validation, MiniMap, zoom, pan
- Workflows saved as structured JSONB in PostgreSQL

### Execution Runtime
- Real workflow engine: parses the graph, executes each node's handler, threads an execution context through `{{request.body.x}}`, `{{rows}}`, `{{httpResponse.body.x}}`, `{{transformed}}`
- **HTTP Request** node — `fetch` with timeout, JSON body handling, response stored in context
- **PostgreSQL** node — parameterised SQL (`$1, $2, ...`) against **any external Postgres database**
- **Transform** node — safe JSON template mapping
- **IF / ELSE** node — whitelist expression evaluator (no `eval` / no arbitrary JS)
- Trace of every node visited, returned in test + live executions
- Execution logs persisted to `execution_logs`

### Live API Publishing
- One click to **Publish** a workflow as a live HTTP endpoint at `/api/runtime/<method><path>`
- Enable/disable endpoints, unpublish, filter by method/path
- **Per-project OpenAPI 3.0 docs** — Swagger UI page + downloadable JSON/YAML

### User Accounts & Access
- Email/password auth (bcrypt hash + JWT)
- **Google Sign-In** (real OAuth 2.0)
- Hardcoded **admin account** (bootstrapped from env) for user management
- Per-user isolation: each user only sees their own projects, workflows, connections
- Admin console: list users, toggle enabled/disabled, delete, view stats

### External Database Connections
- **Connection manager** — add external PostgreSQL databases by host/port/database/user/password
- Passwords encrypted with **AES-256-GCM** (`secrets/crypto.ts`), never stored in workflow JSON
- SSL auto-detected for Neon, AWS RDS, Supabase
- **Test connection** on save before persisting

### Template Gallery & Onboarding
- 3 ready-made templates:
  - 🌤️ **Weather API (Johannesburg)** — open-meteo, no setup
  - 🧥 **Weather Decision API** — IF/ELSE branching
  - 🛒 **Product Catalog (PostgreSQL)** — uses first connection
- One-click "Use template →" creates a project + workflow pre-wired
- First-run onboarding card on empty Dashboard

### Security & Quality
- `@fastify/helmet` — security headers
- `@fastify/rate-limit` — 300 req/min global, **10 req/min on login & register**
- `bodyLimit` 256 KB — prevents giant payload uploads
- CORS env-driven, strict in production
- Parameterised SQL only
- **18 Vitest tests** — JWT, validator rules, runtime execution, IF/ELSE branching
- **GitHub Actions CI** on every PR + push to `main`

### CI/CD Pipeline
- **Jenkins** → builds Docker images → pushes to **Quay.io** → deploys to **OpenShift**
- Health probes (`/health`) on server deployment
- nginx `no-cache` for `index.html`, hashed bundles cached forever
- All secrets injected via OpenShift `Secret`, never in Git

---

## 🏗️ Architecture


---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 6, TypeScript, React Flow (XYFlow) |
| Backend | Node.js 22, Fastify 5, TypeScript |
| Runtime DB access | `pg` (external connections per user) |
| Platform database | Neon PostgreSQL 16 (SSL) |
| Auth | HS256 JWT (node:crypto), bcryptjs, Google OAuth 2.0 |
| Validation | Zod |
| Security | `@fastify/helmet`, `@fastify/rate-limit`, CORS env, 256 KB body limit |
| API docs | `@fastify/swagger`, `@fastify/swagger-ui`, per-project OpenAPI 3.0 |
| Tests | Vitest (18 tests) |
| Containerisation | Docker (multi-stage), nginx-unprivileged for OpenShift |
| CI/CD | Jenkins → Quay.io → OpenShift |
| Cloud | Neon Postgres · Quay.io · OpenShift (Red Hat Developer Sandbox) |

---

## 🚀 Quick Start (local)

### Prerequisites
- Node.js 22+
- npm 10+
- Docker Desktop (for local Postgres)
- A Neon account (or any Postgres — local Docker works too)

### 1. Clone & install

```bash
git clone https://github.com/KhanyiMdze/apiflow-studio.git
cd apiflow-studio
npm install
