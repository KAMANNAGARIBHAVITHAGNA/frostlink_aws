# Architectural Decisions (`DECISIONS.md`)

## ADR-001: Single-Table DynamoDB Design + API Gateway HTTP API + Lambda
- **Decision:** Follow the PRD's recommended stack: Amazon API Gateway (HTTP API) → AWS Lambda (Node.js/TypeScript) → Amazon DynamoDB single table with `TransactWriteItems`.
- **Rationale:** Explicit REST contract, transparent `409` conflict semantics, no AppSync sprawl, easy to verify concurrency with real HTTP requests.

## ADR-002: Dual-Mode DynamoDB Store (Real AWS SDK v3 + Strict Local Transactional Engine)
- **Decision:** Define a clean `TransactionalStore` interface with two implementations:
  1. `DynamoDbStore` using `@aws-sdk/client-dynamodb` and `@aws-sdk/lib-dynamodb` (`TransactWriteCommand` with `ConditionExpression`s).
  2. `LocalDynamoStore` implementing strict single-table PK/SK storage, atomic all-or-nothing `TransactWriteItems`, condition evaluation, version increments, and rollback on failure.
- **Rationale:** The development machine currently has no `aws` CLI or AWS credentials configured. This lets us run the exact same domain logic, RBAC, idempotency, and 50-request concurrency test locally right now while keeping the codebase ready to deploy directly via `infrastructure/template.yaml`. All UI/docs clearly distinguish local transactional mode from live AWS deployment.

## ADR-003: Idempotency Record Keyed by `actorId + idempotencyKey` with Payload Hash
- **Decision:** Store `PK = IDEMP#<actorId>`, `SK = <idempotencyKey>` inside the same `TransactWriteItems` call as the reservation mutation. Replaying with the same payload hash returns the original reservation result without deducting stock again; reusing the same key with a different payload returns `409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_PAYLOAD`.
- **Rationale:** Protects against client retries, double-taps, and network timeouts beyond DynamoDB's short client-request-token window.

## ADR-004: Explicit Accounting Model
- **Stock (`POINT#<pointId>`, `STOCK#<itemType>`):** `totalUsable`, `available`, `reserved`, `damaged`, `version`. Invariant: `available >= 0`, `reserved >= 0`, `available + reserved === totalUsable`.
- **Shelter Request (`SHELTER#<shelterId>`, `REQUEST#<requestId>`):** `requested`, `fulfilled`, `reservedIncoming`, `remainingUnallocated`, `version`, `status`. Invariant: `remainingUnallocated === requested - fulfilled - reservedIncoming >= 0`.
- **Rationale:** Single domain service enforces every delta so no handler can drift from the invariant.

## ADR-005: Separate `frontend/` and `backend/` Workspaces
- **Decision:** Keep clean `backend/` (TypeScript Node/Lambda), `frontend/` (React + TypeScript + Vite + Tailwind), and `infrastructure/` (AWS SAM template) directories matching the PRD repository layout.
- **Rationale:** Clear separation of concerns, easy to inspect, independently testable and deployable.
