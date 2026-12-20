# FrostLink — AWS Deployment & Verification Test Report

**Verified on:** 2026-12-20  
**Backend API:** `https://10htiqzr42.execute-api.ap-south-1.amazonaws.com`  
**Frontend:** `https://frostlink-aws.vercel.app`  
**Region:** `ap-south-1`

---

## 1. Live HTTP & Security Verification

| Check | Endpoint / Action | Expected | Actual | Status |
|---|---|---|---|---|
| Health check | `GET /api/v1/health` | `200 OK`, `storageMode: "aws-dynamodb"`, `authMode: "cognito"` | `HTTP 200`, `{"status": "ok", "backend": "django", "storageMode": "aws-dynamodb", "authMode": "cognito"}` | ✅ PASS |
| Unauthenticated block | `GET /api/v1/shelter-requests` (no JWT) | `401 Unauthorized` | `HTTP 401` | ✅ PASS |
| Unauthenticated block | `GET /api/v1/inventory` (no JWT) | `401 Unauthorized` | `HTTP 401` | ✅ PASS |
| CORS preflight | `OPTIONS /api/v1/shelter-requests` (`Origin: https://frostlink-aws.vercel.app`) | `200 OK` | `HTTP 200` | ✅ PASS |
| Frontend routes | `GET /`, `/console`, `/admin`, `/login`, `/signup` | `200 OK` | All `HTTP 200` | ✅ PASS |

---

## 2. Automated Backend Unit & Concurrency Tests

Command:
```bash
cd backend && DJANGO_DEBUG=true AUTH_MODE=demo .venv/bin/python manage.py check && .venv/bin/python manage.py test core
```
- **Result:** `22/22` tests passed in `4.540s` (`0` Django system check issues).
- Covers quantity validation, atomic reservation accounting, 50-request concurrency oversell prevention, idempotency replay & payload-mismatch rejection, single-release cancellation, state-machine transitions (`RESERVED → PICKED_UP → DELIVERED`), and backend RBAC authorization.

---

## 3. Frontend Verification

Command:
```bash
cd frontend && bun run typecheck && bun run build
```
- **Result:** `tsc --noEmit` passed (`0` errors); `next build` generated `9/9` static pages (`/`, `/_not-found`, `/admin`, `/console`, `/icon.svg`, `/login`, `/signup`) in `3.0s`.

---

## 4. Known Honest Limitations

- The 50-request simultaneous reservation test has been executed in the automated Django backend test suite (`manage.py test core`) and is available interactively via the in-app **Concurrency Lab**; running an unauthenticated burst directly against API Gateway is blocked by the Cognito JWT authorizer and throttling (`20 req/s`).
- Notification preferences persist per user in DynamoDB; outbound email/SNS delivery is intentionally deferred as optional per `FrostLink_PRD_v1.md` FR-10.
- Frontend is hosted on **Vercel** rather than AWS Amplify Hosting; all API, auth, compute, persistence, and logging run on AWS.
- Demo records are clearly labelled `(Demo)` and represent simulated coordination data, not real NGO partnerships.
