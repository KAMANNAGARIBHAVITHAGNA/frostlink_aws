# FrostLink — Reliable Winter Relief Coordination

> **WeMakeDevs × AWS Winter Hacks (Blanket Run)**  
> Server-authoritative winter-relief inventory, shelter demand, and volunteer reservation coordination — built to prevent double-claims and overselling under concurrent requests.

- **Live App:** https://frostlink-aws.vercel.app
- **Console:** https://frostlink-aws.vercel.app/console
- **Admin Panel:** https://frostlink-aws.vercel.app/admin *(restricted to verified `ADMIN` accounts)*
- **Live AWS API:** https://10htiqzr42.execute-api.ap-south-1.amazonaws.com
- **AWS Region:** `ap-south-1` (Asia Pacific — Mumbai)
- **Demo Video:** *(add public/unlisted YouTube URL under 3:00 here)*

> **Note:** Seeded collection points, shelters, inventory counts, and requests are clearly labeled `(Demo)` simulated data — not real NGO partnerships or humanitarian impact metrics.

---

## Problem

Winter-relief drives coordinate scarce blankets, jackets, thermal kits, and wool socks across multiple collection points, shelters, and volunteers. When updates happen through spreadsheets and messages in parallel, two volunteers can claim the same bundle, shelters can be promised stock that no longer exists, and coordinators lose track of what was actually picked up versus delivered.

## Solution

**FrostLink** treats the backend — not the browser — as the single source of truth:

- **Strongly consistent DynamoDB storage** (`ConsistentRead=True`, single-table `PK`/`SK` design) across all Lambda containers and cold starts.
- **Atomic `TransactWriteItems` reservations** updating inventory, shelter demand, reservation, idempotency (`72h` TTL), and audit trail together.
- **Idempotent retries & single-release cancellation** (`Idempotency-Key` + request-body hash; conditional state/version checks).
- **Strict 4-role RBAC** enforced server-side from verified Amazon Cognito JWTs and DynamoDB profile records.
- **Audit trail** with actor, role, entity, version delta, quantity delta, correlation ID, search/dropdown filters, and 10-per-page pagination.

---

## Architecture & AWS Services Used

```text
Browser (Desktop / Tablet / Mobile)
        │
        ▼
Vercel (Next.js 15 Frontend)
        │
        ├──► Amazon Cognito User Pool (SRP Sign-Up / Sign-In, JWT + Silent Refresh)
        │
        ▼  HTTPS + Bearer JWT
Amazon API Gateway (HTTP API — JWT Authorizer, 20 req/s throttling, strict CORS)
        │
        ▼
AWS Lambda (`frostlink-prod-api`, Python 3.12, arm64, 256 MB, warm TTL read cache)
        │
        ├──► Amazon DynamoDB (`frostlink-prod-table`, PAY_PER_REQUEST, SSE, PITR, TTL)
        └──► Amazon CloudWatch Logs (`/aws/lambda/frostlink-prod-api`, 14-day retention)

CI/CD: GitHub Actions ──(OIDC, zero static AWS keys)──► AWS SAM ──► ap-south-1
```

| Layer | Service | Details |
|---|---|---|
| **Frontend** | Vercel (Next.js 15, TypeScript, Tailwind CSS) | Responsive UI, silent Cognito token refresh, opaque rotated `?sid=` + `frostlink_sid` cookie |
| **Auth** | Amazon Cognito (`ap-south-1_zrP4y5Gh0`) | Email verification, SRP auth, restricted `WriteAttributes` (blocks self-elevation) |
| **API** | Amazon API Gateway HTTP API | Cognito JWT Authorizer, throttling (`20 req/s` / `40` burst), exact CORS origin |
| **Compute** | AWS Lambda (`frostlink-prod-api`) | Python 3.12 (`arm64`), 10s timeout, in-memory 10s TTL read cache with instant write invalidation |
| **Database** | Amazon DynamoDB (`frostlink-prod-table`) | Single table, on-demand capacity, encryption at rest, PITR (`prod`), TTL (`expiresAt`), zero `Scan` / `DeleteItem` |
| **Observability** | Amazon CloudWatch Logs | 14-day log retention |
| **CI/CD** | GitHub Actions + IAM OIDC | `aws-ci.yml` on PRs/pushes; `aws-deploy.yml` auto-deploys `main` via AWS SAM with no static access keys |

---

## Role-Based Access Control (RBAC)

| Capability | Collection Coordinator | Shelter Coordinator | Volunteer | Admin |
|---|---:|---:|---:|---:|
| Manage collection point stock & donations | Yes | No | No | Yes |
| Create, update, close & reopen shelter requests | No | Yes | No | Yes |
| Explore & reserve stock (`Idempotency-Key`) | No | No | Yes | Yes |
| Mark `PICKED_UP` | No | No | Own | Yes |
| Mark / acknowledge `DELIVERED` | No | Incoming (scoped) | Own | Yes |
| Cancel unpicked reservation (releases stock once) | Hub (scoped) | No | Own | Yes |
| View Audit Trail (filtered & paginated) | Scoped | Scoped | Own | All |
| Manage users, role grants & `/admin` | No | No | No | Yes |

- `ADMIN` cannot be self-registered on public signup. Pre-authorized email grants live in DynamoDB (`GRANT#EMAIL`).
- All permissions are enforced in Django/Lambda API handlers — hiding UI buttons is never treated as authorization.

---

## Key Features

- **Inventory & Restocking:** Create collection points, record `Donation received`, `Adjustment`, and `Quarantine` movements. Damaged items can never be reserved.
- **Shelter Requests:** Versioned demand requests with `Active requests`, `Open`, `Fulfilled`, and `Closed` tabs, count badges, empty states, and **Reopen** for unfulfilled closed requests. Requests automatically flip to `FULFILLED` once 100% of requested units are marked `DELIVERED`.
- **Reservations & Deliveries:** Atomic `RESERVED → PICKED_UP → DELIVERED` lifecycle (plus `ISSUE_REPORTED` and `CANCELLED`) with `Incoming Deliveries` for Shelter Coordinators, `Hub Pickups` for Collection Coordinators, `My Pickups` for Volunteers, and `All Reservations` for Admins.
- **Concurrency Lab:** Interactive burst test demonstrating oversell prevention, conflict responses (`409`), and correlation IDs.
- **Audit Trail:** Filter by search query, entity, action, and role with 10-per-page pagination.
- **Profile, Settings & Admin Panel (`/admin`):** Personal info & notification preferences persisted in DynamoDB, password/security controls, and Admin user/role management with Scan-free `INDEX#USERS` queries.
- **Session & Cost Optimization:** Silent Cognito refresh-token renewal (one-time login), opaque randomized `?sid=` URL/cookie rotation on new login (no tokens in URLs or cookies), and a 10s Lambda TTL read cache invalidated immediately on every mutation.

---

## Repository Structure

```text
.
├── backend/                # Django API + AWS Lambda WSGI handler + DynamoDB single-table store
├── frontend/               # Next.js 15 + TypeScript + Tailwind CSS console, auth & admin UI
├── infrastructure/         # AWS SAM template (template.yaml)
├── .github/workflows/      # GitHub Actions CI and OIDC CD workflows
├── samconfig.toml          # Credential-free SAM deployment config
└── docs/
    ├── aws/                # Architecture, cost, security, CI/CD, inventory, test & cleanup guides
    ├── product/            # PRD, design tokens, decisions, implementation plan & status
    ├── ARCHITECTURE.md
    ├── api-contract.md
    ├── SECURITY_AUDIT.md
    ├── TEST_REPORT.md
    ├── DEMO_SCRIPT.md
    ├── AI_DESIGN_WORKFLOW.md
    └── third-party-credits.md
```

---

## Local Development & Verification

### Backend (Django + SQLite fallback for local tests)
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
DJANGO_DEBUG=true AUTH_MODE=demo python manage.py migrate
DJANGO_DEBUG=true AUTH_MODE=demo python manage.py check
DJANGO_DEBUG=true AUTH_MODE=demo python manage.py test core
```
*Latest result:* `22/22` tests passing (`0` system check issues).

### Frontend (Next.js 15)
```bash
cd frontend
bun install
bun run typecheck
bun run build
```
*Latest result:* `tsc --noEmit` passing (`0` errors); `9/9` static pages built.

---

## Documentation Index

- **AWS Deployment & Ops:**
  - [AWS Architecture](docs/aws/AWS_ARCHITECTURE.md)
  - [AWS Resource Inventory](docs/aws/AWS_RESOURCE_INVENTORY.md)
  - [AWS Deployment Test Report](docs/aws/AWS_DEPLOYMENT_TEST_REPORT.md)
  - [AWS CI/CD Guide](docs/aws/AWS_CICD_GUIDE.md)
  - [AWS Cost Estimate](docs/aws/AWS_COST_ESTIMATE.md)
  - [AWS Security](docs/aws/AWS_SECURITY.md)
  - [AWS Cleanup Guide](docs/aws/AWS_CLEANUP_GUIDE.md)
- **Product & Design:**
  - [FrostLink PRD v1](docs/product/FrostLink_PRD_v1.md)
  - [Design Tokens & Direction](docs/product/DESIGN.md)
  - [Architecture Decisions](docs/product/DECISIONS.md)
- **API & Credits:**
  - [API Contract](docs/api-contract.md)
  - [Third-Party Credits & Licences](docs/third-party-credits.md)

---

## Known Limitations & Transparency

- Demo records are simulated `(Demo)` data rather than verified NGO inventory.
- Frontend is hosted on **Vercel**; authentication, API, compute, persistence, and logging run on **AWS (`ap-south-1`)**.
- Notification preference toggles persist in DynamoDB; outbound SNS/SES email sending is deferred as optional per PRD FR-10.
- The 50-request simultaneous reservation benchmark is verified in the Django test suite (`manage.py test core`); direct unauthenticated bursts against API Gateway are intentionally blocked by Cognito JWT auth and throttling (`20 req/s`).

## AI Tools & Credits

- Built with assistance from **Google Antigravity** (AI coding agent) during the WeMakeDevs × AWS Winter Hacks window.
- Open-source libraries and licences are credited in [docs/third-party-credits.md](docs/third-party-credits.md).
