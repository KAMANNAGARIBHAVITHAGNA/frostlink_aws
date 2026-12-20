# Contribution Summary — Sujith Putta (Team Leader & Major Contributor)

- **Team:** Silver Star Blazers (4 members)
- **Project:** FrostLink — Reliable Winter Relief Coordination (WeMakeDevs × AWS Winter Hacks)
- **Handle:** `@sujithputta`
- **Role:** **Team Leader & Primary Full-Stack / Cloud Architect (Major Contributor)**

---

## Leadership & Coordination

- Founded the project architecture, broke down the `FrostLink_PRD_v1.md` requirements into concrete milestones, and led day-to-day execution across the 4-member team (**Silver Star Blazers**).
- Owned final code reviews, cross-layer integration (frontend ↔ API Gateway ↔ Lambda ↔ DynamoDB ↔ Cognito), production release sign-off, and hackathon readiness.
- Coordinated task delegation and technical unblocking for UI polish, QA/testing verification, and AWS account/IAM provisioning.

---

## Major Technical Contributions

### 1. Backend API & Core Transaction Engine (Primary Author)
- Designed and built the Django REST backend packaged as a Python 3.12 (`arm64`) AWS Lambda WSGI handler (`backend/lambda_handler.py`).
- Implemented the full single-table **Amazon DynamoDB** operational store (`backend/core/dynamodb_ops.py`) and user store (`backend/core/dynamodb_adapter.py`) using:
  - Strongly consistent reads (`ConsistentRead=True`) eliminating cross-container state drift and stale refreshes.
  - Zero `dynamodb:Scan` and zero `dynamodb:DeleteItem` permissions (least-privilege IAM).
  - Atomic `TransactWriteItems` across inventory, shelter requests, reservations, idempotency records (`72h` TTL), and immutable audit logs.
- Built optimistic version locking (`version`) on inventory and shelter requests, single-release cancellation, automatic `FULFILLED` transitions once `fulfilled >= requested`, and the complete `RESERVED → PICKED_UP → DELIVERED` state machine.

### 2. Authentication, Security & Strict 4-Role RBAC (Primary Author)
- Integrated **Amazon Cognito** SRP sign-up, email verification, sign-in, and verified JWT claim forwarding via API Gateway.
- Enforced strict server-side RBAC across all 4 roles (`COLLECTION_COORDINATOR`, `SHELTER_COORDINATOR`, `VOLUNTEER`, `ADMIN`) with collection-point and shelter scoping — never trusting frontend-supplied roles.
- Built the protected Admin management experience with Scan-free `INDEX#USERS` queries and pre-authorized `GRANT#EMAIL` role grants.
- Implemented one-time login via silent Cognito refresh-token renewal, opaque rotated session IDs (`?sid=`) on every new login, and scoped `frostlink_sid` cookies (never placing raw tokens in URLs or cookies).

### 3. Cost Optimization, CI/CD & Production Deployment (Primary Author)
- Added a warm-Lambda in-memory TTL read cache (`backend/core/cache.py`) with immediate `invalidate_all()` on every mutation to cut repeated DynamoDB RCUs while keeping writes immediately consistent.
- Built and verified the **GitHub Actions + IAM OIDC** CI/CD pipeline (`aws-ci.yml`, `aws-deploy.yml`) with zero static AWS keys, automated `22/22` backend test gates, AWS SAM builds, and post-deployment smoke tests.
- Deployed and verified the live production frontend on **Vercel** (`https://frostlink-aws.vercel.app`) wired directly to the live `ap-south-1` AWS backend.

### 4. Full-Stack Integration & Documentation
- Integrated frontend API clients, session management, role-scoped navigation (including **Incoming Deliveries** and **Hub Pickups**), Shelter Requests UX fixes, and Audit Trail filters/10-per-page pagination.
- Organized the entire repository documentation under `docs/aws/` and `docs/product/`, updated the live AWS resource inventory and deployment test report, and authored the Winter Hacks `README.md`.
