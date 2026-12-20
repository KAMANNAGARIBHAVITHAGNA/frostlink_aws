# FrostLink — AWS Deployment Guide (`ap-south-1`)

## Prerequisites
1. Ensure AWS project `042261826811` plan status clears from `NOT_STARTED` (`aws cloudformation list-stacks --region ap-south-1 --profile frostlink` succeeds without `OptInRequired`).
2. Confirm monthly spend limit in [AWS Settings → Billing](https://settings.aws.com/billing) (currently **`$20.00 USD`**).
3. Deploy `frontend/` to Vercel (Free Hobby tier) and note your exact `https://...vercel.app` URL.

## Stage C — Provision OIDC & IAM Role (After Explicit Approval)
1. Create GitHub OIDC provider (`https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com`).
2. Create IAM role `frostlink-github-deploy` using:
   - Trust policy: [infrastructure/iam/github-oidc-trust-policy.json](infrastructure/iam/github-oidc-trust-policy.json)
   - Inline policy: [infrastructure/iam/github-deploy-policy.json](infrastructure/iam/github-deploy-policy.json)
3. Copy the resulting Role ARN.

## Stage D — Connect GitHub Environment `production`
In `sujithputta02/frostlink_aws` → **Settings → Environments → `production`**:
- **Secret `AWS_DEPLOY_ROLE_ARN`:** `arn:aws:iam::042261826811:role/frostlink-github-deploy`
- **Variable `ALLOWED_ORIGIN`:** Your exact Vercel production URL (`https://...vercel.app`)

## Stage E — Deploy & Wire Vercel
1. Trigger **FrostLink AWS Deploy (OIDC)** (or push to `main` touching `backend/**` or `infrastructure/**`).
2. Copy stack output `ApiBaseUrl` from CloudFormation (`frostlink-production`).
3. Set `NEXT_PUBLIC_API_BASE_URL` on Vercel to `ApiBaseUrl` and redeploy the frontend.
4. Smoke test `GET ${ApiBaseUrl}/api/v1/health`.
