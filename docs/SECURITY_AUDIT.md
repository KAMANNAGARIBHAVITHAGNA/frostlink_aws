# FrostLink — Security Audit Report

**Date:** 2026-12-19  
**Scope:** Full project (`frontend/`, `backend/`, `infrastructure/`)

| # | Audit Check | Result | Action Taken |
|---|---|---|---|
| 0 | Global security rules | **Implemented** | Added [.agents/rules/security.md](.agents/rules/security.md) |
| 1 | Leaked secrets scan | **Pass (0 found)** | No API keys/tokens in `frontend/src` or `backend/core`. Hardened `settings.py` to fail fast if `DJANGO_DEBUG=false` and `DJANGO_SECRET_KEY` is missing or left at default. |
| 2 | XSS & SQL injection | **Pass (0 found)** | 100% parameterized Django ORM queries (`0` raw SQL / `cursor.execute`). `0` `dangerouslySetInnerHTML`, `innerHTML`, or `eval(`. Added security headers middleware (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cache-Control: no-store`) and Next.js security headers (`Permissions-Policy` included). |
| 3 | Rate limiting | **Hardened** | Enforced per-identity limits (`read` 60/m, `reservation_create` 5/m, `reservation_cancel` 5/m, `profile_update` 10/m, `admin` 20/m) **plus** new IP+email **`auth` brute-force limit (10/m)** on login & signup returning `429` + `Retry-After`. No external AI endpoints exist. |
| 4 | Authentication architecture | **Documented** | Local demo uses Django **PBKDF2** (`make_password` / `check_password`) and `secrets.token_urlsafe(32)` tokens — not home-grown crypto. Production migration path to **Amazon Cognito** is already wired in `infrastructure/template.yaml`, `backend/lambda_handler.py` (strips spoofed `x-cognito-*` headers), and `backend/core/auth.py` (`AUTH_MODE=cognito`). |
| 5 | API versioning (`/api/v1/`) | **Implemented** | Mounted `/api/v1/` in `backend/frostlink/urls.py` and `infrastructure/template.yaml` with backwards-compatible `/api/` alias. Switched `frontend/src/lib/api.ts` to `/api/v1/`. |
| 6 | File upload security | **N/A (0 handlers)** | Verified zero `request.FILES`, `<input type="file">`, or multipart upload endpoints exist. Upload validation rules documented in `.agents/rules/security.md` for future work. |
| 7 | Dependency security | **Cleaned** | Removed unused `lottie-react` from `frontend/package.json`. Remaining dependencies (`next`, `react`, `three`, `framer-motion`, `gsap`, `lucide-react`, `django`, `django-cors-headers`, `boto3`) are actively maintained. |

## Authentication Migration Plan (Local Demo → Amazon Cognito)
1. Provision `FrostLinkUserPool` and `FrostLinkUserPoolClient` from `infrastructure/template.yaml` (with `WriteAttributes` restricted so users cannot modify `custom:role` or `custom:scopeId`).
2. Set `AUTH_MODE=cognito`, `DJANGO_DEBUG=false`, `DISABLE_DEMO_RESET=true`, and exact `ALLOWED_ORIGINS` on Lambda.
3. Point the frontend login/signup UI to Cognito SRP/Hosted UI tokens (`Authorization: Bearer <id_token>`); API Gateway validates the JWT signature and forwards verified claims to `backend/lambda_handler.py`.
4. Retire local `AuthSession` / `local-demo` password auth once Cognito is live.
