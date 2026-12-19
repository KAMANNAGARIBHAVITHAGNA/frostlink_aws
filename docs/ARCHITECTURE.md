# Architecture & DynamoDB Schema (`docs/ARCHITECTURE.md`)

## Single-Table DynamoDB Design

| Entity | PK | SK | Key Attributes |
|---|---|---|---|
| Collection Point | `POINT#<pointId>` | `META` | `name`, `address`, `contactLabel`, `status` |
| Inventory Item | `POINT#<pointId>` | `STOCK#<itemType>` | `totalUsable`, `available`, `reserved`, `damaged`, `version` |
| Shelter | `SHELTER#<shelterId>` | `META` | `name`, `address`, `contactLabel`, `status` |
| Shelter Request | `SHELTER#<shelterId>` | `REQUEST#<requestId>` | `itemType`, `requested`, `fulfilled`, `reservedIncoming`, `remainingUnallocated`, `priority`, `status`, `version` |
| Reservation | `RESERVATION#<reservationId>` | `META` | `referenceCode`, `pointId`, `shelterId`, `requestId`, `volunteerId`, `quantity`, `status`, `version` |
| Idempotency Key | `IDEMP#<actorId>` | `<idempotencyKey>` | `requestHash`, `reservationId`, `responseStatus`, `responseBody`, `expiresAt` |
| Audit Event | `ENTITY#<entityId>` | `EVENT#<ISO8601>#<eventId>` | `action`, `actorId`, `actorRole`, `previousVersion`, `newVersion`, `quantityDelta`, `correlationId` |

## Atomic Reservation Transaction (`TransactWriteItems`)

Every reservation executes **5 atomic items in one transaction**:
1. **Update Stock:** `available -= q`, `reserved += q`, `version += 1` with condition `available >= q` (plus `version = expectedStockVersion` when pinned by client).
2. **Update Shelter Request:** `reservedIncoming += q`, `remainingUnallocated -= q`, `version += 1` with condition `status = 'OPEN' AND remainingUnallocated >= q` (plus `version = expectedRequestVersion` when pinned).
3. **Put Reservation:** condition `attribute_not_exists(PK)`.
4. **Put Idempotency Record:** condition `attribute_not_exists(PK)`.
5. **Put Audit Event:** immutable event log entry linked to `correlationId`.

If any single condition fails, **the entire transaction cancels cleanly** with HTTP `409 RESERVATION_CONFLICT` and zero partial deductions.

## Reservation State Machine
- `RESERVED → PICKED_UP` (assigned volunteer or admin)
- `RESERVED → CANCELLED` (releases stock & demand atomically once)
- `PICKED_UP → DELIVERED` (decrements `totalUsable` & `reserved`, increments `fulfilled`, auto-marks request `FULFILLED` if met)
- `PICKED_UP → ISSUE_REPORTED` (assigned volunteer or admin)
- `ISSUE_REPORTED → DELIVERED` (admin, shelter coordinator, or volunteer)
- `ISSUE_REPORTED → CANCELLED` (admin only; releases reserved stock once)

## Cloud Infrastructure (`infrastructure/template.yaml`)
- **Amazon DynamoDB:** On-demand (`PAY_PER_REQUEST`), point-in-time recovery enabled, SSE encryption enabled.
- **Amazon Cognito:** User Pool + App Client (`ALLOW_USER_SRP_AUTH`) with `custom:role` and `custom:scopeId` claims.
- **Amazon API Gateway (HTTP API):** JWT authorizer on `/api/{proxy+}`, unauthenticated `/api/health`.
- **AWS Lambda (Node.js 22, arm64):** Least-privilege DynamoDB IAM policy scoped strictly to `FrostLinkTable`.
- **Amazon CloudWatch Logs:** 14-day retention structured JSON logs keyed by `correlationId`.
