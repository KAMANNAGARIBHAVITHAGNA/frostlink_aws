# FrostLink Product and Engineering Rules

## Source of truth
- `FrostLink_PRD_v1.md` and `DESIGN.md` are the primary specifications.
- Never invent features, partners, user counts, impact metrics, or deployed AWS integrations.

## Product scope
- FrostLink (Blanket Run prompt): winter donation inventory, shelter demand, volunteer reservations, delivery tracking, and audit trail.
- Prioritize the end-to-end reservation workflow and concurrency correctness above visual flourishes.

## Engineering correctness
- Backend is authoritative for inventory and reservation state.
- Never rely on frontend disabled buttons or client-side locks for concurrency protection.
- Use DynamoDB `TransactWriteItems` / conditional writes for stock, demand, reservation, cancellation, and delivery mutations.
- Validate actor identity and permissions in backend handlers.
- Require `Idempotency-Key` for reservations; reject payload mismatches for reused keys.
- Every state transition validates expected status and version.
- Never decrement inventory optimistically before a committed server response.
- Return structured `409` conflicts with `correlationId` and `refreshRequired: true`.
- Record auditable state-changing events for every accepted mutation.
- Keep secrets out of source control and browser bundles.

## UI quality
- Follow `DESIGN.md` tokens and calm field-operations art direction.
- No generic AI SaaS templates, fake metrics, meaningless gradients, glassmorphism, or decorative card nesting.
- Every control performs a real action with loading, empty, error, success, and conflict states.
- Pair status colors with text and icon/shape; never color alone.
- Verify responsive layouts across mobile (320/360/390/430px), tablet (768/1024px), and desktop (1280/1366/1440/1920px).
