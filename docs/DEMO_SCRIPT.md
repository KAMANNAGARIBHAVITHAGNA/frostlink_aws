# FrostLink — 3-Minute Demo Video Script

**Target length:** 2:40–2:55 (safety margin under 3:00 limit).

| Time | Screen / Action | Spoken Script |
|---|---|---|
| **0:00–0:18** | Overview dashboard (desktop) | "Winter-relief drives share scarce blankets and jackets across collection points, shelters, and volunteers. When two volunteers claim the same stock at once, manual tracking breaks down. This is FrostLink." |
| **0:18–0:42** | Switch role to Collection Coordinator → Inventory → add 5 blankets → show audit event | "Collection coordinators track usable versus quarantined stock. Every movement writes an atomic audit event with a correlation ID." |
| **0:42–1:05** | Switch role to Volunteer (Asha) → Explore Needs → reserve 2 blankets → show confirmation code & correlation ID | "Volunteers see matched open needs and reserve stock directly. The server commits the reservation transactionally and returns a reference code." |
| **1:05–1:48** | Open **Concurrency Lab** → click **Run 50-request concurrency test** → show live `10 accepted (201)`, `40 conflicts (409)`, `available=0`, `reserved=10` | "Here is the real problem FrostLink solves. Fifty independent volunteer requests hit the backend simultaneously for ten blankets. Exactly ten succeed, forty fail cleanly with HTTP 409, and inventory never goes negative." |
| **1:48–2:12** | Click **Run 10× idempotency replay test** → show `1 created (201)`, `9 replayed (200)`, 1 unique reservation | "If a volunteer's network retries the same request, our persisted idempotency key ensures it creates only one reservation and never double-deducts stock." |
| **2:12–2:38** | Show `infrastructure/template.yaml` + `backend/src/db/dynamoStore.ts` (and deployed AWS Console if attached) | "FrostLink is architected for API Gateway, AWS Lambda, Cognito, CloudWatch, and DynamoDB single-table `TransactWriteItems`." |
| **2:38–2:52** | My Pickups → Mark picked up → Mark delivered → Audit Trail | "From pickup to delivery, every transition is conditional, role-checked, and auditable. Thank you." |
