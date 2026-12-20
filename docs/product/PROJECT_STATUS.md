# FrostLink Project Status

**Last updated:** 2026-12-19  
**Stack:** Next.js 15 (App Router) + React 19 + **Bun 1.3.14** (`frontend/`) · **Django** + Python 3.14 (`backend/`) · AWS SAM / DynamoDB adapter (`infrastructure/template.yaml`, `backend/core/dynamodb_adapter.py`)

## Completed (Local & Non-AWS)
- [x] Full Next.js 15 App Router landing page (warm cream + deep matcha palette, Ken Burns snowfall hero, rotating 6-item winter relief ring, interactive Three.js frost figure, hairline-ruled team/comparison sections, panoramic 2D winter SVG scroll story, closing band)
- [x] Operations console (`/console`) with role-aware views: Overview, Volunteer Explore, My Pickups (with **Reservation Detail & audit timeline panel**), Inventory, Shelter Requests, Audit Trail, Concurrency Lab, Profile, Settings (admin-only Administration panel)
- [x] Auth UI (`/login`, `/signup`) with RBAC role cards, demo quick-fill accounts, and logout
- [x] Stage-specific vector delivery animations (`ActionSuccessLottie.tsx`) for `reserved`, `pickup`, `delivered`, `stock`, `cancelled`, `rush`
- [x] Django backend with SQLite DB `CheckConstraint`s, atomic conditional updates, idempotency records, and `GET /api/reservations/<id>` detail endpoint
- [x] Demand-change flagging (`reassignmentReviewRequired` + `affectedReservationIds`) when shelter demand is reduced/closed with active reservations
- [x] Per-identity minute-bucket rate limiting (`429 Too Many Requests` + `Retry-After`) in `core/rate_limit.py` and DynamoDB atomic counter helper
- [x] Hardened `infrastructure/template.yaml` (`python3.12` arm64 Lambda, HTTP API throttling, restricted CORS, least-privilege IAM without `Scan`/`DeleteItem`, DynamoDB TTL `expiresAt`, conditional PITR, Cognito `WriteAttributes` lockdown) + `backend/lambda_handler.py` WSGI bridge with spoof-header stripping and JWT authorizer claim forwarding
- [x] **19 / 19 Django tests passing** (`3.102s`) including 3× 50-thread concurrent claims vs 10 blankets (`0` oversold), 10× duplicate retry burst, RBAC, rate limiting, reservation detail, demand-change flagging, and Lambda header-stripping
- [x] **Frontend `bun run typecheck` (`tsc --noEmit`) passing** (`0` errors)
- [x] Documentation complete: `README.md`, `DESIGN.md`, `AWS_COST_SECURITY_PLAN.md`, `AWS_DEPLOYMENT_CHECKLIST.md`, `docs/TEST_REPORT.md`, `docs/api-contract.md`, `docs/third-party-credits.md`, `docs/DEMO_SCRIPT.md`

## Pending (AWS & Submission Only)
- [ ] Connect AWS CLI / SAM CLI and approve deployment of `infrastructure/template.yaml`
- [ ] Wire full DynamoDB CRUD/transition methods beyond `reserve_atomic` and rate-limit buckets if DynamoDB replaces SQLite for all endpoints
- [ ] Run concurrency test against deployed AWS DynamoDB table + verify CloudWatch logs
- [ ] Deploy frontend (e.g., AWS Amplify Hosting) and set exact `ALLOWED_ORIGINS`
- [ ] Run `bun run build` after stopping the active `bun run dev` server and complete responsive screenshot QA across `360px` / `390px` / `768px` / `1280px` / `1440px`
- [ ] Publish public GitHub repo, record YouTube demo (`< 3 min`), complete WeMakeDevs submission form & student verification before **20 Dec 2026, midnight IST**
