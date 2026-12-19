# FrostLink — API Contract

All endpoints are prefixed with `/api`. Responses include `x-correlation-id`. Errors return JSON `{ error, message, correlationId, refreshRequired, retryAfter? }`.

## Authentication & Headers
- **Local demo mode (`AUTH_MODE=demo`):** `Authorization: Bearer <session_token>` or `x-demo-actor: <actorKey>`.
- **AWS Cognito mode (`AUTH_MODE=cognito`):** Verified JWT via API Gateway HTTP API `CognitoAuthorizer` (forwarded safely by `backend/lambda_handler.py`; spoofed client `x-cognito-*` headers are stripped).
- **Idempotency:** `POST /api/reservations` requires `Idempotency-Key`. Replays return `x-idempotency-replayed: true`.

## Rate Limits (Per Identity, HTTP `429` + `Retry-After`)
| Category | Limit | Endpoints |
|---|---:|---|
| `read` | 60 req/min | `GET /overview`, `/points`, `/inventory`, `/shelters`, `/shelter-requests`, `/me/reservations`, `/reservations/:id`, `/audit` |
| `reservation_create` | 5 req/min | `POST /reservations` |
| `reservation_cancel` | 5 req/min | `POST /reservations/:id/cancel` |
| `profile_update` | 10 req/min | `PATCH /me/profile`, `PATCH /me/notifications` |
| `admin` | 20 req/min | `GET/PATCH /admin/users*`, `POST /points`, `POST /shelter-requests`, `POST /demo/reset` |

## Endpoints

| Method | Path | Roles | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Backend health, storage mode, auth mode |
| `POST` | `/api/auth/signup` | Public | Role-based signup (`ADMIN` self-signup blocked) |
| `POST` | `/api/auth/login` | Public | Email/password login returning session token |
| `POST` | `/api/auth/logout` | Any | Revoke current session |
| `GET` | `/api/demo/actors` | Public (demo only) | List demo RBAC personas |
| `POST` | `/api/demo/reset` | `ADMIN` | Reset demo dataset (disabled when `DISABLE_DEMO_RESET=true`) |
| `GET` | `/api/me` | Any | Current authenticated user profile, role & scope |
| `PATCH` | `/api/me/profile` | Any | Update permitted personal fields (`fullName`, `displayName`, `phone`) |
| `PATCH` | `/api/me/notifications` | Any | Persist notification preferences |
| `GET` | `/api/admin/users` | `ADMIN` | List/search/filter users |
| `PATCH` | `/api/admin/users/:userId` | `ADMIN` | Manage role/scope/status (blocks self-demotion) |
| `GET` | `/api/overview` | Any | Aggregated stock, demand, pickup summary |
| `GET` | `/api/points` | Any | List collection points |
| `POST` | `/api/points` | `COLLECTION_COORDINATOR`, `ADMIN` | Create collection point |
| `GET` | `/api/inventory` | Any | List all usable/reserved/damaged inventory |
| `GET` | `/api/points/:pointId/inventory` | Any | Inventory for a single collection point |
| `POST` | `/api/points/:pointId/stock-movements` | `COLLECTION_COORDINATOR`, `ADMIN` | `DONATION_ADDED`, `ADJUSTMENT`, or `QUARANTINE` |
| `GET` | `/api/shelters` | Any | List shelters |
| `GET` | `/api/shelter-requests` | Any | List shelter requests (`?status=OPEN`) |
| `POST` | `/api/shelter-requests` | `SHELTER_COORDINATOR`, `ADMIN` | Create shelter demand request |
| `PATCH` | `/api/shelter-requests/:requestId` | `SHELTER_COORDINATOR`, `ADMIN` | Update request (returns `reassignmentReviewRequired` + `affectedReservationIds` if active reservations exist) |
| `POST` | `/api/reservations` | `VOLUNTEER`, `ADMIN` | Atomically reserve stock (`Idempotency-Key` required) |
| `GET` | `/api/me/reservations` | Any | Volunteer's own pickups (or all for coordinators/admin) |
| `GET` | `/api/reservations/:reservationId` | Owner / Scoped Coord / `ADMIN` | Single reservation detail + audit timeline |
| `POST` | `/api/reservations/:id/pickup` | Owner / `ADMIN` | `RESERVED → PICKED_UP` |
| `POST` | `/api/reservations/:id/delivery` | Owner / `SHELTER_COORDINATOR` / `ADMIN` | `PICKED_UP → DELIVERED` |
| `POST` | `/api/reservations/:id/issue` | Owner / `ADMIN` | `PICKED_UP → ISSUE_REPORTED` |
| `POST` | `/api/reservations/:id/cancel` | Owner / `COLLECTION_COORDINATOR` / `ADMIN` | `RESERVED → CANCELLED` (releases stock once) |
| `GET` | `/api/audit` | Scoped / `ADMIN` | Filterable audit trail (`?entityId=...`) |

## Standard Status Codes
- `200` OK / replayed idempotent reservation
- `201` Created
- `400` Validation error
- `401` Unauthenticated
- `403` Forbidden (RBAC or disabled demo reset)
- `404` Not found
- `409` Conflict (`RESERVATION_CONFLICT`, `IDEMPOTENCY_KEY_REUSED`, `REQUEST_VERSION_CONFLICT`, `INVALID_STATE_TRANSITION`, `DEMAND_BELOW_COMMITTED`)
- `429` Rate limited (`RATE_LIMITED`, includes `Retry-After` header)
- `500` Internal error (safe message + `correlationId`)
