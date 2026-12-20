# FrostLink Implementation Plan

## Phase 0 — Repository Audit & Planning (Complete)
- Read `FrostLink_PRD_v1.md` in full (1,059 lines).
- Verified workspace tools: Node `v25.9.0`, npm `11.12.1`, Python `3.14.7`, Git `2.54.0`, Docker present; AWS CLI/SAM/CDK not installed, no AWS credentials configured.
- Produced `.agents/rules/frostlink.md`, `DESIGN.md`, `DECISIONS.md`, `PROJECT_STATUS.md`, and `docs/AI_DESIGN_WORKFLOW.md`.

## Phase 1 — Backend & Atomic Domain Engine
- Shared domain types & validation (`backend/src/types.ts`, `backend/src/validation.ts`).
- Role-based access control (`backend/src/auth.ts`) supporting Cognito JWT verification in AWS and clearly labelled demo actor headers/tokens in local development.
- DynamoDB single-table repository (`backend/src/db/`) using AWS SDK v3 `TransactWriteItemsCommand` / conditional expressions.
- Strict local DynamoDB-compatible transactional store (`backend/src/db/localDynamoStore.ts`) implementing real atomic condition-expression checking, version bumping, all-or-nothing rollback, and mutual exclusion so local tests and demos execute the exact same transaction specification as AWS DynamoDB.
- Domain services:
  - Collection points & stock movements (add, adjust, quarantine).
  - Shelter requests (create, update with version check, close).
  - Atomic reservation (`POST /api/reservations` with `Idempotency-Key` + request hash).
  - Delivery state machine (`RESERVED -> PICKED_UP -> DELIVERED`, `PICKED_UP -> ISSUE_REPORTED`, `ISSUE_REPORTED -> DELIVERED/CANCELLED`).
  - Safe single-release cancellation (`POST /api/reservations/:id/cancel`).
  - Audit trail & correlation IDs.
  - Deterministic demo reset (`POST /api/demo/reset`, admin only).
- HTTP API server (`backend/src/server.ts`) and AWS Lambda entrypoint (`backend/src/lambda.ts`).
- AWS SAM / CloudFormation template (`infrastructure/template.yaml`) for API Gateway HTTP API, Lambda, DynamoDB table, Cognito User Pool, IAM least-privilege policies, and CloudWatch Logs.

## Phase 2 — Automated Tests (Release Blocker)
- Unit tests: quantity validation, stock/demand arithmetic, state machine transitions, RBAC rules, idempotency hash.
- Integration tests: full atomic reservation, insufficient stock, insufficient demand, stale stock/request version, duplicate idempotency replay, payload mismatch on reused key, single-release cancellation, invalid state transition rejection.
- **50-Request Concurrency Test:** 50 simultaneous HTTP reservations competing for 10 units → accepted = 10, rejected (`409`) = 40, `available = 0`, `reserved = 10`, invariant preserved across multiple runs.

## Phase 3 — Frontend Application (React + TypeScript + Vite + Tailwind)
- Design tokens in `frontend/src/styles/tokens.css`.
- Typed API client with centralized `Idempotency-Key`, correlation ID tracking, and structured `409` conflict parsing.
- Responsive `AppShell`: persistent desktop sidebar, compact top bar with clearly labelled Demo Role selector, mobile header + bottom navigation bar.
- Screens:
  1. **Overview Dashboard** (summary strip, inventory snapshot, open shelter needs, recent audit activity).
  2. **Inventory & Collection Points** (add stock, adjust/quarantine damaged items, create collection point, freshness timestamps).
  3. **Shelter Needs** (create/update/close requests with priority, due date, version indicator, fulfillment progress).
  4. **Volunteer Explore & Reserve** (open needs matched deterministically with usable stock, quantity stepper, server-authoritative reservation modal, explicit success & `409` conflict states).
  5. **My Pickups & Deliveries** (reservation state transitions: Picked up, Delivered, Report Issue, Cancel/Release with confirmation).
  6. **Audit Trail** (filterable event log with entity, action, actor, version delta, quantity delta, correlation ID).
  7. **Concurrency Lab** (runs the real 50-request simultaneous reservation test against the live backend API and displays actual server results, latency, invariants, and correlation IDs).
  8. **Settings / Demo Admin** (deterministic demo reset, environment indicator showing Local Transactional Mode vs AWS Mode).

## Phase 4 — Verification & Quality Gates
- Run `npm test` (unit + integration + 50-request concurrency test).
- Run TypeScript strict typecheck and production build for both backend and frontend.
- Start backend + frontend and verify end-to-end flows and responsive layout across viewports.

## Phase 5 — Submission Readiness
- Complete `README.md`, `docs/ARCHITECTURE.md`, `docs/API_CONTRACTS.md`, `docs/DATABASE_SCHEMA.md`, `docs/SECURITY.md`, `docs/TEST_REPORT.md`, `docs/DEMO_SCRIPT.md`, `.env.example`.
- Update `PROJECT_STATUS.md` with exact verified results and honest limitations.
