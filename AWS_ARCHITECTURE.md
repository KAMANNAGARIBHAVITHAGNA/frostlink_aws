# FrostLink — AWS Architecture (`ap-south-1`)

- **Project:** `042261826811` (`New Project`, new AWS experience)
- **Selected Region:** `ap-south-1` (single-region constraint)
- **Monthly Spend Limit (hard pause):** `$20.00 USD` (verified in AWS Settings → Billing; current spend: `$0.00`)
- **Repository / Branch:** `sujithputta02/frostlink_aws` (`main`)

## Architecture
- **Frontend:** Vercel (Next.js 15 + Bun) using `NEXT_PUBLIC_API_BASE_URL`
- **Auth:** Amazon Cognito User Pool (`frostlink-production-users`) + App Client (`frostlink-production-web`)
- **API:** Amazon API Gateway HTTP API (CORS locked to `AllowedOrigin`, throttling `20 rps / 40 burst`)
- **Compute:** AWS Lambda (`frostlink-production-api`, `python3.12`, `arm64`, `256 MB`, `10s`, no provisioned concurrency)
- **Database:** Amazon DynamoDB single table (`frostlink-production-table`, `PAY_PER_REQUEST`, `expiresAt` TTL on `IDEMP#`/`RATE#`, encryption at rest)
- **Monitoring:** Amazon CloudWatch Logs (`/aws/lambda/frostlink-production-api`, `14`-day retention)
- **CI/CD:** GitHub Actions using IAM OIDC federation (`token.actions.githubusercontent.com`) — zero long-lived access keys

See [AWS_DEPLOYMENT_ARCHITECTURE.md](AWS_DEPLOYMENT_ARCHITECTURE.md) for the Mermaid diagram and DynamoDB single-table key schema.
