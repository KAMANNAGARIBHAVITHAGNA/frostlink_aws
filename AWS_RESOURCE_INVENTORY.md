# FrostLink — AWS Resource Inventory

**Current Deployed Count:** **0 AWS resources exist.**  
All resources below are **planned** in `infrastructure/template.yaml` and will only be created after explicit owner approval.

| Logical ID | Resource Name Pattern | AWS Service | Essential? | Persistence | Tags |
|---|---|---|---|---|---|
| `FrostLinkTable` | `frostlink-<env>-table` | DynamoDB (on-demand, TTL) | **Yes** | Persistent (keep for demo; delete after hackathon if desired) | `Project=FrostLink`, `Environment`, `Owner`, `Purpose=single-table-store` |
| `FrostLinkUserPool` | `frostlink-<env>-users` | Cognito User Pool | **Yes** | Persistent | `Project=FrostLink`, `Environment`, `Owner` |
| `FrostLinkUserPoolClient` | `frostlink-<env>-web` | Cognito App Client | **Yes** | Persistent | Inherited via User Pool |
| `FrostLinkHttpApi` | SAM-generated HTTP API | API Gateway HTTP API | **Yes** | Ephemeral (recreatable) | `Project=FrostLink`, `Environment`, `Owner` |
| `FrostLinkApiFunction` | `frostlink-<env>-api` | Lambda (`python3.12`, `arm64`) | **Yes** | Ephemeral (recreatable) | `Project=FrostLink`, `Environment`, `Owner`, `Purpose=winter-relief-api` |
| `FrostLinkLogGroup` | `/aws/lambda/frostlink-<env>-api` | CloudWatch Logs (`14d` retention) | **Yes** | Auto-expires after 14d | `Project=FrostLink`, `Environment`, `Owner` |
| SAM Artifact Bucket | `aws-sam-cli-managed-default-*` | S3 (created by `--resolve-s3`) | Temp (deploy only) | Temporary — safe to empty & delete post-demo | Standard SAM tags |
| Vercel Project | `frostlink-frontend` | Vercel (external free tier) | **Yes** (hybrid) | External — no AWS charge | N/A |

**Banned / Absent Resources:** `0` NAT Gateways, `0` EC2 instances, `0` RDS/Aurora databases, `0` ElastiCache/Redis clusters, `0` OpenSearch domains, `0` EKS clusters.
