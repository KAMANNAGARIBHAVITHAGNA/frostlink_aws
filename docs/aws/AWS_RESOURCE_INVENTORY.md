# FrostLink — AWS Resource Inventory

**Last verified:** 2026-12-20  
**AWS Region:** `ap-south-1` (Asia Pacific — Mumbai)  
**GitHub Repository:** `sujithputta02/frostlink_aws` (branch: `main`)  
**CI/CD Auth:** GitHub Actions OIDC (`sts.amazonaws.com`, zero static AWS keys in GitHub)

---

## Deployed Resources

| Service | Resource Name / Identifier | Configuration |
|---|---|---|
| **Amazon API Gateway (HTTP API)** | `https://10htiqzr42.execute-api.ap-south-1.amazonaws.com` | JWT Authorizer (`CognitoAuthorizer`), throttling `20 req/s` (`40` burst), CORS restricted to `https://frostlink-aws.vercel.app`, unauthenticated `OPTIONS` & `/api/v1/health` |
| **AWS Lambda** | `frostlink-prod-api` | `python3.12`, `arm64`, `256 MB`, `10s` timeout, no provisioned concurrency |
| **Amazon DynamoDB** | `frostlink-prod-table` | Single-table (`PK`/`SK`), `PAY_PER_REQUEST`, encryption at rest (`SSE`), PITR enabled (`prod`), TTL on `expiresAt` |
| **Amazon Cognito User Pool** | `ap-south-1_zrP4y5Gh0` (`frostlink-prod-users`) | Email sign-in, auto-verified email, password policy (min 10 chars, upper/lower/number), restricted `WriteAttributes` (prevents self-elevation) |
| **Amazon Cognito App Client** | `4trim9b323lai45fnhpb0i4ek8` (`frostlink-prod-web`) | `ALLOW_USER_SRP_AUTH`, `ALLOW_REFRESH_TOKEN_AUTH`, no client secret |
| **Amazon CloudWatch Logs** | `/aws/lambda/frostlink-prod-api` | `14`-day log retention |
| **AWS IAM (Deploy Role)** | `frostlink-github-deploy` | OIDC trust restricted to `sujithputta02/frostlink_aws` |
| **Frontend Hosting (Vercel)** | `https://frostlink-aws.vercel.app` | Next.js 15 static export connected to API Gateway + Cognito via `NEXT_PUBLIC_*` env vars |

---

## DynamoDB Single-Table Partitions

All operational and user data uses strongly consistent reads (`ConsistentRead=True`), **no `dynamodb:Scan`**, and **no `dynamodb:DeleteItem`**:

| Partition (`PK`) | Sort Key (`SK`) | Purpose |
|---|---|---|
| `USER#<subId>` | `PROFILE` | User profile, role, operational scope, notification prefs |
| `INDEX#USERS` | `USER#<subId>` | Scan-free Admin user directory (`Query`) |
| `GRANT#EMAIL` | `<email>` | Pre-authorized email-to-role grants |
| `META#SEED` | `V1` | One-time atomic seed marker |
| `COLL#POINTS` | `POINT#<pointId>` | Collection points |
| `COLL#INVENTORY` | `<pointId>#<itemType>` | Usable, available, reserved, damaged counts + `version` |
| `COLL#SHELTERS` | `SHELTER#<shelterId>` | Shelters |
| `COLL#REQUESTS` | `REQUEST#<requestId>` | Shelter requests + optimistic `version` |
| `COLL#RESERVATIONS` | `RES#<reservationId>` | Reservations + lifecycle state & `version` |
| `COLL#AUDIT` | `<ISO8601>#<eventId>` | Immutable audit trail (newest first) |
| `IDEMP#<actorId>` | `<idempotencyKey>` | Reservation deduplication (72h TTL) |
| `RATE#<actorId>#<cat>` | `<minuteBucket>` | Per-identity rate limit bucket (1h TTL) |

---

## Explicitly Avoided (Cost Protection)

No EC2, RDS, NAT Gateway, EKS, OpenSearch, ElastiCache, Lambda@Edge, or provisioned concurrency are deployed.
