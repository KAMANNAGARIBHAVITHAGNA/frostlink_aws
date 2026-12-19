# FrostLink — AWS Deployment Approval Checklist

**Current Status:** ⛔ **NOT DEPLOYED — AWS ACCOUNT NOT CONNECTED**  
Zero AWS provisioning commands may run until every pre-flight item below is checked and explicitly approved by the owner.

## 1. Pre-Deployment Readiness (Code & IaC)
- [x] Update `infrastructure/template.yaml` to **`python3.12` (`arm64`)**, `256 MB`, `10s` timeout.
- [x] Restrict API Gateway `CorsConfiguration.AllowOrigins` to `!Ref AllowedOrigin` (no wildcard `'*'`).
- [x] Remove `dynamodb:Scan` and `dynamodb:DeleteItem` from Lambda runtime IAM policy.
- [x] Add HTTP API stage throttling (`20 rps` / `40 burst`).
- [x] Enable DynamoDB TTL (`expiresAt`) for `IDEMP#` and `RATE#` items; conditional PITR (`prod` only).
- [x] Restrict Cognito App Client `WriteAttributes` (`email`, `name`, `phone_number`).
- [x] Add spoof-header-safe JWT claim forwarding in `backend/lambda_handler.py`.
- [x] Implement GitHub Actions CI/CD (`.github/workflows/ci.yml` + `cd.yml` with `dry_run: true` default).
- [x] Pass all GitHub Actions checks on PR #2 (`7/7` green) and merge to `main`.
- [ ] Complete remaining DynamoDB CRUD/transition methods in `backend/core/dynamodb_adapter.py` (beyond `reserve_atomic` and rate-limit buckets) and wire `core/services.py` to switch on `DYNAMODB_TABLE_NAME`.
- [ ] Wire frontend login/signup to Cognito when `NEXT_PUBLIC_AUTH_MODE=cognito`.
- [ ] Verify current unit prices in [AWS Pricing Calculator](https://calculator.aws) for the selected region.

## 2. Account & Budget Setup (Owner Action)
- [ ] Connect non-root IAM / OIDC deployment role (`AWS_DEPLOY_ROLE_ARN`).
- [ ] Confirm `$100` credit balance, expiry date, and exclusions.
- [ ] Configure AWS Budgets alerts at `$5, $10, $20, $30, $40, $60, $80, $90, $100`.
- [ ] Choose one AWS region (e.g., `ap-south-1`).

## 3. Deployment Steps (After Approval)
- [ ] Deploy frontend (`frontend/`) to Vercel Free tier; copy exact production URL.
- [ ] Run GitHub Actions **FrostLink CD** workflow with `environment=demo`, `allowed_origin=<VERCEL_URL>`, `dry_run=false`.
- [ ] Set `NEXT_PUBLIC_API_BASE_URL` on Vercel to the stack output `ApiBaseUrl` and redeploy frontend.

## 4. Post-Deployment Verification
- [ ] `GET /api/v1/health` returns `200` with `authMode: "cognito"`.
- [ ] Unauthenticated protected route returns `401`.
- [ ] Volunteer calling stock mutation returns `403`.
- [ ] 50 simultaneous reservations vs 10 blankets allocate exactly 10 (`0` oversold).
- [ ] Duplicate `Idempotency-Key` returns original reservation without double deduction.
- [ ] Rapid burst triggers `429 RATE_LIMITED` + `Retry-After`.
- [ ] CloudWatch log retention is `14` days and contains zero tokens/passwords.
- [ ] Confirm Billing Console spend after 24h is minimal (`< $5`).
