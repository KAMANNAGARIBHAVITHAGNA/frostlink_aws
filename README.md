# FrostLink — Reliable Winter Relief Coordination

**Stack:** **Next.js 15 (App Router) + Bun** (`frontend/`) · **Django 6 / Python** (`backend/`) · **AWS DynamoDB adapter & SAM template** (`infrastructure/`)  
**Hackathon prompt:** Blanket Run — WeMakeDevs × AWS Winter Hacks (17–20 December 2026)

> **Core engineering claim:** Donation inventory can never be oversold when volunteers act simultaneously, and every reservation and delivery transition is atomic, idempotent, and auditable.

---

## Architecture
```text
Browser (Desktop / Tablet / Mobile)
            │
            ▼
Next.js 15 App Router (React 19 · TypeScript · Tailwind CSS 4 · Bun)
            │  /api/* rewrite proxy → Django API
            ▼
Django Backend (Python 3 · transaction.atomic + conditional UPDATE)
  • SQLite (local dev with CheckConstraints + serialized write lock)
  • AWS DynamoDB boto3 TransactWriteItems adapter (core/dynamodb_adapter.py)
            │
            ▼
Amazon CloudWatch Logs / DynamoDB (infrastructure/template.yaml)
```

## Quick Start (Local)

### 1. Run Django backend tests (including 3× 50-thread concurrency test)
```bash
cd backend
.venv/bin/python manage.py test core -v 2
```

### 2. Start the Django API (`http://127.0.0.1:8000`)
```bash
cd backend
.venv/bin/python manage.py migrate
.venv/bin/python manage.py runserver 8000
```
*(Demo data is already seeded in `backend/db.sqlite3`. To re-seed, run `.venv/bin/python manage.py shell -c "from core.seed import seed_demo_data; seed_demo_data('standard')"`.)*

### 3. Start the Next.js frontend with **Bun** (`http://localhost:3000`)
```bash
cd frontend
bun install
bun run dev
```

## Verified Results
See [docs/TEST_REPORT.md](docs/TEST_REPORT.md):
- **Django tests:** **8 / 8 passed** in `0.158s`
- **3 × 50 concurrent reservation threads vs 10 blankets:** `10` accepted (`201`), `40` rejected (`409`), `available = 0`, `reserved = 10`, `total_usable = 10` every round.
- **10× duplicate `Idempotency-Key` burst:** `1` created, `9` replayed, `1` unique reservation ID, stock deducted exactly once.
- **Frontend:** Next.js 15 production build via `bun run build` (no `npm`).

## Project Layout
- `frontend/` — Next.js App Router, React 19, TypeScript, Tailwind CSS 4, `bun.lock`
- `backend/` — Django project (`frostlink/`), domain app (`core/`), models, atomic services, `dynamodb_adapter.py`, tests
- `infrastructure/template.yaml` — AWS SAM template (DynamoDB, Cognito, API Gateway, CloudWatch)
- `DESIGN.md` — Design tokens and responsive layout rules
- `docs/` — Architecture, test report, demo script, AI design workflow

## Known Limitations
- Local dev uses SQLite + demo role header (`x-demo-actor`) when AWS Cognito/DynamoDB credentials are not configured.
- `aws` CLI / `sam` CLI are not installed in this environment, so live AWS deployment has not been executed yet.
- All demo organisations and inventory counts are fictional seed data.
