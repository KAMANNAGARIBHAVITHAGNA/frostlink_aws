# FrostLink — AWS Cost Estimate & $100 Credit Protection Plan

**Status:** **No AWS Resources Deployed — Zero Current Spend**  
**Credit Budget Ceiling:** USD **$100**  
**Target Hackathon Demo Spend:** Keep as close to **$0–$10** as Free Tier and actual traffic allow.

> **Important:** Actual AWS prices vary by region, account Free Tier eligibility, taxes, and promotional credit exclusions. All unit costs below are intentionally marked **To verify** — check [AWS Pricing Calculator](https://calculator.aws) for your chosen region (`ap-south-1` vs `us-east-1`) before approving deployment.

---

## 1. Internal $100 Budget Allocation

| Category | Ceiling | Notes |
|---|---:|---|
| Core serverless (Lambda, API Gateway HTTP API, Cognito) | $35 | Serverless pay-per-request only |
| Database (DynamoDB on-demand + TTL) | $10 | PITR disabled on `dev`/`demo`; enabled only on `prod` |
| Monitoring (CloudWatch Logs, 14-day retention) | $5 | Errors, conflicts, and auth events only |
| Testing & temporary resources | $10 | Concurrency & smoke testing |
| Emergency reserve (unspent buffer) | $40 | Untouched |
| **Total** | **$100** | |

---

## 2. Per-Service Estimate Matrix

| Service | Essential? | Configuration | Assumed Demo Load | Est. Cost |
|---|---|---|---|---:|
| **Vercel Hosting** (Next.js 15) | Yes (hybrid) | Hobby free tier | Low hackathon traffic | $0 (subject to Vercel Hobby terms) |
| **Amazon API Gateway (HTTP API)** | Yes | 1 HTTP API, throttled `20 rps / 40 burst` | < 50k requests | **To verify** |
| **AWS Lambda** | Yes | `python3.12` `arm64`, 256 MB, 10s timeout, no provisioned concurrency | < 50k invocations | **To verify** |
| **Amazon DynamoDB** | Yes | 1 table, `PAY_PER_REQUEST`, `expiresAt` TTL on `IDEMP#`/`RATE#`, PITR off for `demo` | < 10 MB, < 50k RCU/WCU | **To verify** |
| **Amazon Cognito** | Yes | 1 User Pool, < 50 demo users | < 50 MAUs | **To verify** |
| **Amazon CloudWatch Logs** | Yes (minimal) | 1 log group, **14-day retention** | < 50 MB | **To verify** |
| **Amazon S3 (SAM deploy bucket)** | Temp (deploy only) | Created by `sam deploy --resolve-s3` | Small Lambda zip | **To verify** (clean up after demo) |
| **S3 (user uploads) / SNS / SES** | Optional (deferred) | Not created | 0 | $0 |
| **NAT Gateway / EC2 / RDS / ElastiCache / OpenSearch / EKS** | **Banned** | Not used | 0 | **$0** |

---

## 3. Budget Alert Thresholds (Alerts Do Not Hard-Stop Spend)

Configure **AWS Budgets** before deploying:

| Spend | Action |
|---:|---|
| $5 | Inspect initial consumption in Cost Explorer |
| $10 | Check per-service cost breakdown |
| $20 | Verify steady-state demo consumption |
| $30 | Pause non-essential testing |
| $40 | Require explicit written approval for further spend |
| $60 | Stop optional services and reassess |
| $80 | Freeze new resource creation |
| $90 | Emergency review & prepare shutdown |
| $100 | Execute `AWS_CLEANUP_GUIDE.md` immediately |
