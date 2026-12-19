# FrostLink — Test Report

**Last executed:** 2026-12-19  
**Backend test command:** `backend/.venv/bin/python backend/manage.py test core -v 2`  
**Frontend typecheck command:** `cd frontend && bun run typecheck`

## Summary

| Suite | Result | Duration | Notes |
|---|---|---:|---|
| Django Backend (`core.tests`) | **19 / 19 passed** | `3.102s` | In-memory SQLite with DB `CheckConstraint`s |
| Frontend TypeScript (`tsc --noEmit`) | **PASS (0 errors)** | — | Strict mode |
| Frontend Production Build (`bun run build`) | Pending | — | Deferred while user's `bun run dev` server is active |
| Live AWS DynamoDB Integration | Not run | — | AWS not connected yet |

## Detailed Backend Test Results

- **Domain invariants (`FrostLinkDomainTests` — 6/6):**
  - `test_rejects_invalid_quantities` — ok
  - `test_enforces_rbac_server_side` — ok
  - `test_quarantine_maintains_inventory_invariant` — ok
  - `test_idempotency_replay_and_payload_mismatch` — ok
  - `test_lifecycle_and_forbid_skip_pickup` — ok
  - `test_single_release_cancellation` — ok
- **Rate limiting (`FrostLinkRateLimitTests` — 3/3):**
  - `test_reservation_limit_blocks_6th_request_per_identity` — ok (5/min per user, isolated per identity)
  - `test_http_429_includes_retry_after_header` — ok (`429` + `Retry-After` + `RATE_LIMITED`)
  - `test_profile_and_admin_limits_enforced` — ok (10/min profile, 20/min admin)
- **RBAC & accounts (`FrostLinkRbacAccountTests` — 5/5):**
  - `test_self_signup_blocks_admin_role` — ok
  - `test_user_cannot_elevate_own_role_or_scope` — ok
  - `test_non_admin_blocked_from_admin_user_management` — ok
  - `test_admin_can_manage_roles_and_deactivate_but_not_self_demote` — ok
  - `test_login_succeeds_for_demo_user_and_rejects_wrong_password` — ok
- **Reservation detail, safety & Lambda bridge (`FrostLinkDetailAndSafetyTests` — 3/3):**
  - `test_reservation_detail_rbac_and_timeline` — ok (owner `200` with audit trail, other volunteer `403`)
  - `test_demand_reduction_flags_active_reservations_for_review` — ok (`reassignmentReviewRequired` + `affectedReservationIds`)
  - `test_lambda_handler_strips_spoofed_cognito_headers` — ok (client headers stripped; authorizer claims forwarded)
- **Concurrency & idempotency stress (`FrostLinkConcurrencyTests` — 2/2):**
  - `test_50_concurrent_claims_never_oversell` — ok (**3 rounds × 50 threads vs 10 blankets → exactly 10 accepted (`201`), 40 rejected (`409`), 0 oversold**)
  - `test_10_concurrent_duplicate_retries_create_one_reservation` — ok (**1 created, 9 replayed, 1 reservation row**)

## Note on Limitations
All tests above ran against local Django/SQLite (with mutex-serialized transactions + conditional `UPDATE ... WHERE` guards + DB `CheckConstraint`s). Re-run the concurrency test against the deployed AWS DynamoDB table once provisioned.
