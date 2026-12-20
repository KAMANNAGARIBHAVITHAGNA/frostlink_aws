# FrostLink — AWS Cost Optimisation, Security & Resource Governance Plan

**Status:** **AWS NOT CONNECTED — ZERO RESOURCES PROVISIONED**  
**Credit Budget Ceiling:** USD **$100** (hackathon demo target: **$0–$10** actual burn via serverless pay-per-use + Free Tier eligibility to verify before deploy)  
**Primary Reference:** `FrostLink_PRD_v1.md`  
**Audit Date:** 2026-12-19

> **Hard Rule:** Do not run `sam deploy`, `aws cloudformation deploy`, or any provisioning command until the repository audit findings below are resolved, current regional pricing is checked in the AWS Pricing Calculator, and the owner explicitly approves deployment.

---

## 1. Repository Audit: Planned vs. Implemented AWS Services

| Service | Classification | Current Repo Status | Likely Cost Drivers |
|---|---|---|---|
| **Amazon DynamoDB** (single-table, `PAY_PER_REQUEST`) | **Essential** | Adapter implemented in [dynamodb_adapter.py](backend/core/dynamodb_adapter.py); table defined in [template.yaml](infrastructure/template.yaml) | Read/write request units, transactions (2× WCU per item), PITR backups, stored GB |
| **Amazon API Gateway (HTTP API)** | **Essential** | Defined in [template.yaml](infrastructure/template.yaml) with Cognito JWT authorizer | Million HTTP requests (much cheaper than REST API) |
| **AWS Lambda** (arm64, single modular monolith) | **Essential** | Template currently stale (`nodejs22.x` / `../backend/dist`) — **must update to Python runtime before deploy** | GB-seconds compute + invocation count (keep memory at 256 MB, timeout 10–15s, no provisioned concurrency) |
| **Amazon Cognito** (User Pool + App Client) | **Essential** | Defined in [template.yaml](infrastructure/template.yaml); backend currently uses local Django `AuthSession` (`auth_provider="local-demo"`) | Monthly Active Users (MAUs), email verification sends |
| **Amazon CloudWatch Logs** | **Essential (minimal)** | Log group defined with **14-day retention** | Ingested GB/month + retention storage |
| **AWS Amplify Hosting** | **Optional** | Not configured yet (Next.js 15 app currently runs locally with Bun) | Build minutes + bandwidth served (consider static export if dynamic SSR is unnecessary) |
| **Amazon SNS / SES** | **Optional (deferred)** | Notification prefs stored in DB only; no SNS/SES wired | Messages/emails sent — keep off until core demo is live |
| **Amazon S3** | **Unnecessary for MVP** | Not used (avatars use initials; sprite sheet is in `frontend/public/`) | Storage & requests — omit |
| **NAT Gateway / EC2 / RDS / Aurora / ElastiCache / OpenSearch / EKS** | **Explicitly banned** | None present | Always-on hourly charges that would burn the $100 credit balance rapidly |

---

## 2. Critical Findings From Inspecting `infrastructure/template.yaml`

1. **Runtime drift (blocker):** [infrastructure/template.yaml](infrastructure/template.yaml) still references `Runtime: nodejs22.x` and `CodeUri: ../backend/dist`, whereas the backend is now **Django / Python** (`backend/core/`). Do not deploy this template until updated for Python Lambda (e.g., `python3.12` + `arm64`, single monolith handler).
2. **CORS wildcard:** `AllowOrigins: ['*']` must be narrowed to the exact deployed frontend origin(s) in `demo`/`prod`.
3. **IAM `dynamodb:Scan` & `DeleteItem`:** Remove `Scan` from runtime IAM policy once all list patterns use `Query` / `GetItem`; keep `DeleteItem` strictly off the runtime role where soft-status/TTL suffices.
4. **Missing API Gateway throttling:** Add explicit `DefaultRouteSettings` (`ThrottlingRateLimit`, `ThrottlingBurstLimit`) in HTTP API.
5. **PITR cost toggle:** `PointInTimeRecoveryEnabled: true` is great for `prod`, but consider disabling it on short-lived `frostlink-dev-*` tables to reduce unnecessary backup charges.
6. **Cognito `custom:role` mutability:** In [template.yaml](infrastructure/template.yaml), `role` and `scopeId` are marked `Mutable: true` — ensure app client **cannot** write those attributes directly (`WriteAttributes` restricted!) so users can never self-elevate through Cognito tokens.

---

## 3. $100 AWS Credit Budget Allocation

| Category | Ceiling | Target Demo Usage |
|---|---:|---:|
| Core application (Lambda, API Gateway HTTP API, Cognito, Amplify) | $35 | < $5 |
| Database & storage (DynamoDB on-demand) | $10 | < $2 |
| Monitoring & logging (CloudWatch, 14-day retention) | $5 | < $1 |
| Testing & temporary resources | $10 | < $2 |
| Emergency reserve (unspent buffer) | $40 | $40 untouched |
| **Total** | **$100** | **Target < $10–$20** |

> Budgets & billing alerts do **not** automatically stop AWS spending. Always verify regional pricing and promotional credit exclusions before deploying.

### Alert Thresholds
| Spend | Required Action |
|---:|---|
| $5 | Review initial consumption in Cost Explorer |
| $10 | Inspect per-service breakdown |
| $20 | Verify steady-state demo consumption |
| $30 | Pause non-essential resources |
| $40 | Require explicit written approval for further spend |
| $60 | Stop optional services and reassess |
| $80 | Freeze all new resource creation |
| $90 | Emergency review + prepare shutdown |
| $100 | Hard stop — execute cleanup checklist |

---

## 4. API Rate-Limiting & Abuse Protection Strategy

No always-on Redis/ElastiCache. Combine two low-cost layers:
1. **API Gateway HTTP API stage throttling** (burst + steady rate per stage).
2. **Per-identity sliding-window check** inside DynamoDB (`PK = RATE#<actorId>#<category>`, `SK = <minuteBucket>`, TTL auto-cleanup) returning **HTTP `429 Too Many Requests`** + `Retry-After`.

| Endpoint Category | Initial Limit | Layer |
|---|---:|---|
| Dashboard & overview reads | 60 req/min/user | API GW + app |
| Inventory & request reads | 60 req/min/user | API GW + app |
| Reservation creation (`POST /api/reservations`) | 5 req/min/user | API GW + DynamoDB counter |
| Reservation cancellation | 5 req/min/user | API GW + DynamoDB counter |
| Profile / notification updates | 10 req/min/user | API GW + DynamoDB counter |
| Auth (`/login`, `/signup`) | Cognito built-in rate controls | Cognito |
| Admin user/role operations | 20 req/min/admin | API GW + app |

---

## 5. DynamoDB Access-Pattern & Cost Review

| Entity | PK | SK | Operation | Cost Notes |
|---|---|---|---|---|
| Collection Point | `POINT#<id>` | `META` | `GetItem` | Tiny item |
| Inventory Item | `POINT#<id>` | `STOCK#<itemType>` | `GetItem` / `UpdateItem` (in Tx) | Conditional `available >= qty` |
| Shelter Request | `SHELTER#<id>` | `REQUEST#<reqId>` | `Query` / `UpdateItem` (in Tx) | Conditional `status=OPEN AND remaining>=qty` |
| Reservation | `RESERVATION#<id>` | `META` | `GetItem` / `PutItem` (in Tx) | Immutable `referenceCode` |
| Idempotency | `IDEMP#<actorId>` | `<key>` | `GetItem` / `PutItem` (in Tx) | **Enable DynamoDB TTL** (e.g. 24–72h) |
| Audit Event | `ENTITY#<id>` | `EVENT#<ISO>#<evtId>` | `Query` / `PutItem` (in Tx) | Avoid unbounded scans; paginate `Limit` |
| Rate Limit Bucket | `RATE#<actorId>#<cat>` | `<YYYYMMDDHHMM>` | `UpdateItem` | **Enable DynamoDB TTL** (1h) |

**Never** remove `TransactWriteItems` or conditional expressions from reservation/cancellation to save cents—data integrity is FrostLink's core guarantee.

---

## 6. Estimated Cost Table (To Verify Before Provisioning)

| Service | Proposed Config | Assumed Demo Load | Est. Cost |
|---|---|---|---:|
| Lambda | Python arm64, 256 MB, 10s timeout, no provisioned concurrency | < 50k reqs, ~150 ms avg | To verify in AWS Pricing Calculator (typically Free Tier eligible) |
| API Gateway HTTP API | 1 HTTP API, default stage throttled | < 50k reqs | To verify |
| DynamoDB | Single table, `PAY_PER_REQUEST`, TTL on `IDEMP`/`RATE` | < 10 MB, < 50k WCU/RCU | To verify |
| Cognito | 1 User Pool, Essentials/Lite tier, < 50 demo users | < 50 MAUs | To verify |
| Amplify Hosting | Optional (1 branch, manual/demo deploy) | Small static/Next build | To verify |
| CloudWatch Logs | 14-day retention, errors/conflicts/auth only | < 50 MB | To verify |

*Prices are intentionally marked **To verify** rather than invented. Check [AWS Pricing Calculator](https://calculator.aws) for your chosen region (e.g. `ap-south-1` or `us-east-1`) and verify your account's exact Free Tier & credit exclusions before approving deployment.*

---

## 7. Local-First Workflow (Current State)
- **Frontend:** `cd frontend && bun run dev` (`http://localhost:3000`, zero AWS calls)
- **Backend:** `cd backend && .venv/bin/python manage.py runserver 8000` (SQLite + RBAC + DB `CheckConstraint`s + `13/13` tests passing)
- **Switch to AWS later:** Set `AUTH_MODE=cognito`, `DYNAMODB_TABLE_NAME=frostlink-demo-table`, `DISABLE_DEMO_RESET=true`, and exact `ALLOWED_ORIGINS`.

---

## 8. Security & Logging Controls
- **Least-privilege IAM:** Separate deploy role from Lambda runtime role; scope table ARN strictly to `frostlink-demo-table`.
- **No secrets in code/logs:** Never log `Authorization`, passwords, session tokens, or full phone numbers.
- **No self-elevation:** `PATCH /api/me/profile` rejects `role`, `userId`, `scopeId`, `organisation`, `accountStatus` with `403`.
- **Encryption:** AWS-managed SSE enabled at rest on DynamoDB; HTTPS-only in transit.
- **CloudWatch hygiene:** Log errors, `409` conflicts, `429` throttles, auth failures, and admin changes—not every successful `GET`.

---

## 9. Resource Naming, Tagging & Cleanup
- Naming: `frostlink-dev-*`, `frostlink-demo-*`, `frostlink-prod-*`
- Required tags: `Project=FrostLink`, `Environment=demo`, `Owner=<owner>`, `Created=<YYYY-MM-DD>`, `Purpose=WinterHacks-Demo`
- Cleanup after hackathon (manual, verified):
  1. Confirm demo video & screenshots are saved.
  2. Export any needed audit log summary.
  3. Delete temporary stack via `sam delete --stack-name frostlink-demo` (only after explicit confirmation).
  4. Verify in Cost Explorer & Billing Console that no orphaned Log Groups, User Pools, or Amplify apps remain.
