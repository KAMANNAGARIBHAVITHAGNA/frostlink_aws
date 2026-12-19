# FrostLink — AWS Deployment Approval Checklist

**Current Status:** ⛔ **NOT APPROVED / AWS NOT CONNECTED**  
Do not run any AWS provisioning command until every pre-flight item below is checked and explicitly approved by the owner.

## 1. Pre-Deployment Blockers (Must Fix First)
- [ ] Update [infrastructure/template.yaml](infrastructure/template.yaml) from stale `nodejs22.x` (`../backend/dist`) to the **Django/Python** Lambda package (or confirm deployment target).
- [ ] Restrict API Gateway `CorsConfiguration.AllowOrigins` from `'*'` to the exact frontend URL(s).
- [ ] Remove `dynamodb:Scan` from Lambda runtime IAM policy once all list queries use `Query` / `GetItem`.
- [ ] Add explicit API Gateway HTTP API stage throttling (`ThrottlingRateLimit` + `ThrottlingBurstLimit`).
- [ ] Add DynamoDB TTL attribute configuration (`expiresAt`) for `IDEMP#` and `RATE#` items.
- [ ] Restrict Cognito App Client `WriteAttributes` so users cannot modify `custom:role` or `custom:scopeId`.
- [ ] Ensure `AUTH_MODE=cognito` and `DISABLE_DEMO_RESET=true` are set for non-local environments.
- [ ] Verify current pricing in [AWS Pricing Calculator](https://calculator.aws) for the selected region (`ap-south-1` vs `us-east-1`).

## 2. Account & Budget Setup (Before Deploying)
- [ ] Connect AWS CLI profile scoped to a non-root IAM identity (`aws sts get-caller-identity`).
- [ ] Confirm $100 credit balance, expiration date, and excluded services/taxes.
- [ ] Create **AWS Budgets** alerts at `$5`, `$10`, `$20`, `$30`, `$40`, `$60`, `$80`, `$90`, `$100` (note: alerts do not hard-stop spending).
- [ ] Choose a single region (avoid multi-region replication).
- [ ] Prepare tagging: `Project=FrostLink`, `Environment=demo`, `Owner`, `Created`, `Purpose`.

## 3. Approval Gate Summary (Present to Owner)
1. Final architecture diagram (no NAT Gateway, EC2, RDS, ElastiCache, OpenSearch, or EKS).
2. Complete resource inventory (`frostlink-demo-*`).
3. Verified regional cost estimate (short-term demo + monthly).
4. IAM policy review (least-privilege, no wildcard resources).
5. Security review (JWT verification, RBAC, CORS, encryption, no secret logs).
6. Rollback plan (CloudFormation stack rollback + keep local demo functional).
7. Cleanup plan (`sam delete --stack-name frostlink-demo` + manual orphan check).

## 4. Post-Deployment Verification
- [ ] `GET /api/health` returns `200` with `authMode: "cognito"`.
- [ ] Unauthenticated protected route returns `401`.
- [ ] Volunteer calling stock mutation returns `403`.
- [ ] 50 simultaneous reservations against 10 blankets allocate exactly 10 (`0` oversold).
- [ ] Duplicate `Idempotency-Key` returns original reservation without double deduction.
- [ ] Rapid burst triggers `429 Too Many Requests` cleanly.
- [ ] Check CloudWatch log retention is `14` days and contains zero tokens/passwords.
- [ ] Confirm spend in Billing Console after 24h is well below `$5`.
