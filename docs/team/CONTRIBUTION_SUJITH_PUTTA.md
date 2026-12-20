# Contribution Summary — Sujith Putta (Team Leader)

- **Team:** Silver Star Blazers
- **Project:** FrostLink — Reliable Winter Relief Coordination (WeMakeDevs × AWS Winter Hacks)
- **Handle:** `@sujithputta`
- **Role:** Team Leader · Full-Stack & Cloud Architect

---

## Key Contributions

### 1. System Architecture & End-to-End Leadership
- Led product direction, technical architecture, and scope alignment against `FrostLink_PRD_v1.md`.
- Coordinated integration across backend services, frontend console, AWS cloud resources, and submission deliverables.

### 2. Backend Engineering & Data Consistency
- Designed and implemented the Django REST API packaged for AWS Lambda (`python3.12`, `arm64`).
- Built the single-table **Amazon DynamoDB** operational and user stores (`dynamodb_ops.py`, `dynamodb_adapter.py`) using strongly consistent reads (`ConsistentRead=True`), zero `Scan` / `DeleteItem` permissions, and atomic `TransactWriteItems` across inventory, shelter requests, reservations, idempotency (`72h` TTL), and audit logs.
- Implemented server-side optimistic version locking (`version`) and automatic request status transitions (`FULFILLED` once `fulfilled >= requested`).

### 3. Authentication, Security & 4-Role RBAC
- Integrated **Amazon Cognito** SRP sign-up/sign-in with verified JWT claims forwarded by API Gateway.
- Enforced strict 4-role RBAC (`COLLECTION_COORDINATOR`, `SHELTER_COORDINATOR`, `VOLUNTEER`, `ADMIN`) directly in backend handlers with hub/shelter scoping.
- Added silent Cognito refresh-token renewal (one-time login), opaque randomized session ID (`?sid=`) rotation on new login, and scoped `frostlink_sid` cookies.
- Added the protected Admin management module with Scan-free `INDEX#USERS` queries and `GRANT#EMAIL` pre-authorization.

### 4. Performance, Cost Optimization & CI/CD
- Added a warm-Lambda in-memory TTL read cache (`cache.py`) with immediate invalidation on every write to reduce DynamoDB read costs without sacrificing consistency.
- Connected GitHub Actions CI/CD using **IAM OIDC federation** (no static AWS keys) with automated backend test gates and post-deployment smoke tests.
- Deployed and verified the production frontend on **Vercel** (`https://frostlink-aws.vercel.app`) against the live AWS `ap-south-1` API.

### 5. Documentation & Final Review
- Organized repository documentation cleanly under `docs/aws/` and `docs/product/`, updated live AWS resource inventory and deployment test reports, and authored the hackathon `README.md`.
