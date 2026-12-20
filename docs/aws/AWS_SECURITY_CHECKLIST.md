# FrostLink — AWS Security Checklist

**Related Audit:** `docs/SECURITY_AUDIT.md` (already passed in CI on PR #2).

## Authentication & Identity
- [x] Backend strictly separates `AUTH_MODE=demo` from `AUTH_MODE=cognito` (`backend/core/auth.py`).
- [x] `backend/lambda_handler.py` **strips** any client-supplied `x-cognito-*` headers and forwards claims **only** from API Gateway's verified `requestContext.authorizer.jwt.claims`.
- [x] Cognito App Client `WriteAttributes` restricted to `email`, `name`, `phone_number` — users **cannot** modify `custom:role` or `custom:scopeId` (`infrastructure/template.yaml`).
- [x] Password policy enforced (`MinimumLength: 10`, uppercase, lowercase, number; signup UI + backend also require special character).
- [ ] Configure frontend to send Cognito JWT (`Authorization: Bearer <id_token>`) once the User Pool is deployed.

## Authorization & RBAC
- [x] Four exact PRD roles enforced server-side: `VOLUNTEER`, `COLLECTION_COORDINATOR`, `SHELTER_COORDINATOR`, `ADMIN`.
- [x] Self-signup blocks `ADMIN` (`403 FORBIDDEN_ROLE`).
- [x] Profile updates block `role`, `userId`, `scopeId`, `organisation`, `accountStatus` (`403 FORBIDDEN_FIELD`).
- [x] Admin cannot demote or deactivate themselves.
- [x] `GET /api/v1/reservations/<id>` enforces volunteer ownership and coordinator hub/shelter scope.
- [x] `POST /api/v1/demo/reset` restricted to `ADMIN` and disabled when `DISABLE_DEMO_RESET=true`.

## API, CORS, Rate Limiting & Headers
- [x] API Gateway HTTP API CORS restricted to `!Ref AllowedOrigin` (no wildcard `'*'`).
- [x] Django `CORS_ALLOWED_ORIGINS` driven by `ALLOWED_ORIGINS` env var; `DEBUG=false` requires non-default `DJANGO_SECRET_KEY`.
- [x] Security headers added in Django middleware (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cache-Control: no-store`) and Next.js (`Permissions-Policy` included).
- [x] API Gateway stage throttling configured (`ThrottlingRateLimit: 20`, `ThrottlingBurstLimit: 40`).
- [x] Application per-identity minute-bucket rate limits returning `429 RATE_LIMITED` + `Retry-After`: `auth` (`10/m` IP+email), `read` (`60/m`), `reservation_create` (`5/m`), `reservation_cancel` (`5/m`), `profile_update` (`10/m`), `admin` (`20/m`).
- [x] `/api/v1/` versioning enforced (+ backwards-compatible `/api/` alias).

## IAM & Secrets Hygiene
- [x] Least-privilege Lambda runtime IAM: `GetItem`, `PutItem`, `UpdateItem`, `Query`, `ConditionCheckItem` only (**no `dynamodb:Scan`, no `dynamodb:DeleteItem`**).
- [x] GitHub Actions CD uses **AWS OIDC** (`AWS_DEPLOY_ROLE_ARN`) instead of long-lived IAM access keys.
- [x] `.gitignore` excludes `.env*`, `node_modules/`, `.venv/`, `.next/`, `db.sqlite3`.
- [x] GitHub Actions security scan + GitGuardian checks passed (`0` secrets leaked).
- [x] Separate deployment IAM role (`AWS_DEPLOY_ROLE_ARN`) from Lambda runtime role before first deploy.
