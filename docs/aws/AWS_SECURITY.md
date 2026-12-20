# FrostLink — AWS Security Controls

- **OIDC Federation:** [infrastructure/iam/github-oidc-trust-policy.json](infrastructure/iam/github-oidc-trust-policy.json) trusts **only** `repo:sujithputta02/frostlink_aws:ref:refs/heads/main` and `repo:sujithputta02/frostlink_aws:environment:production` with `aud: sts.amazonaws.com` (zero wildcards, zero permanent keys).
- **Deployment vs Runtime Separation:**
  - Deployment role (`frostlink-github-deploy`): [infrastructure/iam/github-deploy-policy.json](infrastructure/iam/github-deploy-policy.json)
  - Lambda runtime role (created by SAM): `GetItem`, `PutItem`, `UpdateItem`, `Query`, `ConditionCheckItem` only — **no `dynamodb:Scan`, no `dynamodb:DeleteItem`**.
- **Auth & RBAC:** Cognito JWT validated at API Gateway; `backend/lambda_handler.py` strips client-spoofed `x-cognito-*` headers before forwarding verified claims; App Client `WriteAttributes` excludes `custom:role` and `custom:scopeId`.
- **Rate Limiting & Throttling:** API Gateway HTTP API (`20 rps / 40 burst`) + per-identity minute buckets (`auth 10/m`, `read 60/m`, `reservation_create 5/m`, `reservation_cancel 5/m`, `profile_update 10/m`, `admin 20/m`) returning `429` + `Retry-After`.
- **Encryption & Transport:** HTTPS everywhere, DynamoDB SSE enabled, Django security headers middleware, strict `ALLOWED_ORIGINS` CORS.
