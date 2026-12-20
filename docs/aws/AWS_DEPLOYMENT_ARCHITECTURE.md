# FrostLink — Hybrid AWS Deployment Architecture

**Status:** **Design & IaC Ready — ZERO AWS Resources Provisioned**  
**Credit Budget Ceiling:** USD **$100** (target demo burn: minimal serverless pay-per-use)  
**Primary Reference:** `FrostLink_PRD_v1.md`

> **Stack Note:** The prompt mentions React + TypeScript + Vite; the implemented repository (`frontend/`) uses **Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS 4 + Bun**. Vercel's free Hobby tier natively supports Next.js 15 without any rewrite or framework change.

---

## 1. Hybrid Architecture Diagram

```mermaid
flowchart LR
    U[Browser — Desktop / Tablet / Mobile] --> V[Vercel Hosting\nNext.js 15 + Bun]
    U -->|SRP Sign-in / JWT| C[Amazon Cognito\nUser Pool + App Client]
    V -->|HTTPS + Bearer JWT\n/api/v1/*| G[Amazon API Gateway\nHTTP API + Throttling]
    G -->|Authorizer Claims| L[AWS Lambda\npython3.12 arm64, 256 MB, 10s]
    L -->|Query / GetItem /\nTransactWriteItems| D[(Amazon DynamoDB\nSingle Table, On-Demand, TTL)]
    L -.->|Errors, Conflicts, Auth\n14-day retention| W[Amazon CloudWatch Logs]
```

**Explicitly excluded (cost protection):** NAT Gateway, EC2, RDS/Aurora, ElastiCache/Redis, OpenSearch, EKS/Kubernetes, S3 (not needed for MVP), SNS/SES (optional, deferred until core demo is live).

---

## 2. Core Service Responsibilities

| Layer | Service | Status in Repo | Role |
|---|---|---|---|
| **Frontend** | **Vercel** (Free tier) | Ready (`frontend/`) | Hosts Next.js 15 app; calls backend via `NEXT_PUBLIC_API_BASE_URL` |
| **Auth** | **Amazon Cognito** | IaC ready (`infrastructure/template.yaml`) + claim bridge (`backend/lambda_handler.py`) | Managed sign-in, email verification, JWT issuance. `WriteAttributes` restricted so users cannot modify `custom:role` or `custom:scopeId` |
| **API** | **Amazon API Gateway (HTTP API)** | IaC ready | Routes `/api/v1/*` (and `/api/*` alias), validates Cognito JWT, applies CORS & stage throttling (`20 req/s`, burst `40`) |
| **Compute** | **AWS Lambda (`python3.12`, `arm64`)** | Handler ready (`backend/lambda_handler.py`) | Single modular monolith reusing Django WSGI across warm invocations; `256 MB` RAM, `10s` timeout, no provisioned concurrency |
| **Database** | **Amazon DynamoDB** | Single-table schema & `reserve_atomic` + rate-bucket adapter ready (`backend/core/dynamodb_adapter.py`) | Authoritative stock, shelter demand, reservations, idempotency keys (`72h` TTL), rate-limit buckets (`1h` TTL), and audit trail |
| **Observability** | **Amazon CloudWatch Logs** | IaC ready | Essential errors, conflicts, and auth failures only; **14-day retention** |

---

## 3. DynamoDB Single-Table Access Patterns (Zero Scans)

| Entity | PK | SK | Primary Ops | Notes |
|---|---|---|---|---|
| Collection Point | `POINT#<pointId>` | `META` | `GetItem` / `PutItem` | Metadata & status |
| Inventory Item | `POINT#<pointId>` | `STOCK#<itemType>` | `GetItem` / `UpdateItem` (in Tx) | Conditional `available >= qty` |
| Shelter | `SHELTER#<shelterId>` | `META` | `GetItem` / `PutItem` | Metadata & status |
| Shelter Request | `SHELTER#<shelterId>` | `REQUEST#<reqId>` | `Query` / `UpdateItem` (in Tx) | Conditional `#st = OPEN AND remainingUnallocated >= qty` |
| Reservation | `RESERVATION#<id>` | `META` | `GetItem` / `PutItem` (in Tx) | Immutable `referenceCode` |
| Idempotency | `IDEMP#<actorId>` | `<key>` | `GetItem` / `PutItem` (in Tx) | **`expiresAt` TTL (72h)** |
| Rate Limit Bucket | `RATE#<actorId>#<cat>` | `<minuteBucket>` | `UpdateItem` | Atomic `ADD`, **`expiresAt` TTL (1h)** |
| Audit Event | `ENTITY#<entityId>` | `EVENT#<ISO>#<evtId>` | `Query` / `PutItem` (in Tx) | Append-only event trail |

---

## 4. Implementation Gaps Before Live AWS Switch

1. **Full DynamoDB persistence:** `core/dynamodb_adapter.py` currently implements `reserve_atomic` and `check_and_increment_rate_limit`. When replacing SQLite completely in AWS, add DynamoDB handlers for `stock_movements`, `shelter_requests`, `pickup`/`delivery`/`cancel`, `audit`, and `profile`.
2. **Frontend Cognito token wiring:** Login/signup pages currently call the Django local-demo endpoints (`/api/v1/auth/login`, `/api/v1/auth/signup`). Wire the frontend to obtain Cognito ID tokens when `NEXT_PUBLIC_AUTH_MODE=cognito`.
3. **Environment variables:**
   - **Vercel (frontend):** `NEXT_PUBLIC_API_BASE_URL` = API Gateway invoke URL (no secrets).
   - **Lambda (backend):** `ENVIRONMENT`, `DYNAMODB_TABLE_NAME`, `AUTH_MODE=cognito`, `DISABLE_DEMO_RESET=true`, `DJANGO_DEBUG=false`, `DJANGO_SECRET_KEY` (strong random value), `ALLOWED_ORIGINS` (exact Vercel domain), `RATE_LIMIT_ENABLED=true`.
