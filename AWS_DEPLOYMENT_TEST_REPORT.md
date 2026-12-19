# FrostLink — Deployment & Verification Test Report

**Last updated:** 2026-12-19  
**AWS Deployment Status:** **Not deployed yet** (AWS account not connected).

## 1. Local & CI Test Results (Verified)

| Suite | Environment | Result | Evidence |
|---|---|---|---|
| **Django Backend (`core.tests`)** | Local SQLite (in-memory) + DB `CheckConstraint`s | **22 / 22 passed** (`4.634s`) | Domain invariants, RBAC, strong password, reservation detail, demand-change flagging, rate limiting (`429` + `Retry-After`), API v1 & security headers, Lambda spoof-header stripping |
| **50-Thread Concurrency Test** | Local Django (`TransactionTestCase`) | **PASS (3/3 rounds)** | `50` simultaneous claims vs `10` blankets → exactly **`10` accepted (`201`)**, **`40` rejected (`409`)**, **`0` oversold**, final `available=0`, `reserved=10` |
| **10× Duplicate Idempotency Burst** | Local Django (`TransactionTestCase`) | **PASS** | `1` reservation created, `9` replayed, `1` row persisted |
| **GitHub Actions CI (PR #2 → `main`)** | Ubuntu runners | **7 / 7 checks passed** | Backend Tests (`19s`/`21s`), Frontend Typecheck & Next.js Build (`26s`/`37s`), Security Scan & SAM Template Lint (`16s`/`17s`), GitGuardian (`1s`) |
| **Frontend Typecheck (`tsc --noEmit`)** | Local Bun `1.3.14` | **PASS (`0` errors)** | Strict TypeScript |

## 2. Live AWS Verification (Pending Deployment)

| Check | Status | Target |
|---|---|---|
| Deployed `GET /api/v1/health` (`authMode: "cognito"`) | Pending | API Gateway HTTP API + Lambda |
| Live Cognito JWT rejection (`401`) & RBAC (`403`) | Pending | Cognito + Lambda |
| Live 50-request concurrency test against DynamoDB | Pending | Amazon DynamoDB `TransactWriteItems` |
| Live duplicate `Idempotency-Key` replay | Pending | Amazon DynamoDB `IDEMP#` + TTL |
| Live `429 RATE_LIMITED` + `Retry-After` burst check | Pending | API Gateway throttling + DynamoDB `RATE#` |
| CloudWatch 14-day retention & no sensitive logs | Pending | Amazon CloudWatch Logs |
| Vercel production URL ↔ AWS CORS handshake | Pending | Vercel + API Gateway |
| 24h AWS Billing Console spend review | Pending | AWS Cost Explorer |
