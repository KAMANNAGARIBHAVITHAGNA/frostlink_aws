# FrostLink - Product Requirements Document (PRD)

**Project codename:** FrostLink  
**Hackathon prompt:** Blanket Run  
**Event:** WeMakeDevs x AWS Builder Center - Winter Hacks (17-20 December 2026)  
**Document version:** 1.0  
**Prepared:** 19 December 2026 (IST)  
**Status:** Build specification for hackathon MVP  
**Primary objective:** Deliver a reliable, demonstrably AWS-backed winter-relief coordination workflow and a submission package that complies with the published event rules.

> **Positioning:** FrostLink helps winter-relief collection points, shelters and volunteers coordinate scarce blanket and jacket inventory. Its core engineering promise is that a donation bundle cannot be over-claimed when volunteers act at the same time, and every reservation and delivery transition is auditable.

---

## 0. Read this first - build priorities

This is a hackathon PRD, not a multi-quarter enterprise roadmap. Build the smallest complete, reliable workflow before adding breadth.

**Must ship:**
1. Collection point inventory with quantity and condition.
2. Shelter demand requests with remaining quantity and urgency.
3. Volunteer pickup reservation against a specific collection-point stock item and shelter request.
4. Atomic reservation using DynamoDB conditional/transactional writes.
5. A reproducible concurrent-claim test showing that stock is never oversold.
6. Delivery lifecycle: reserved -> picked up -> delivered, with cancellation/release handled safely.
7. Responsive coordinator and volunteer interfaces.
8. A public GitHub repository, short write-up and YouTube demo video under three minutes.

**Do not spend MVP time on:** AI chat, payment, route optimisation, a native mobile app, complex maps, donor social feeds, multi-organisation billing, or offline-first synchronisation. Add notifications only after the transactional workflow is proven.

**Definition of success:** A judge can understand the problem in 15 seconds, complete the workflow without explanation, see AWS genuinely used, and watch a simultaneous-claim test prove the main engineering claim.

---

## 1. Event compliance and submission constraints

The official Winter Hacks page describes a four-day online AWS hackathon running 17-20 December 2026, with submissions closing at midnight IST on Sunday, 20 December 2026. The published submission consists of three items: a public repository, a YouTube demo video of up to three minutes, and a short write-up explaining the problem, build and AWS usage. Judges assess submitted materials only; there is no live demo or call. If the video does not show a feature, the judges are told not to count it.

The event's judging criteria are:
- **Idea and impact:** Who it helps and why it is useful this winter.
- **Built on AWS:** Real AWS service or AWS open-source use; the video must show it. AWS use is mandatory to win a prize.
- **Design and usability:** Clear navigation and a product understandable to someone outside the team.
- **Execution:** A working feature is more valuable than many incomplete features.
- **Demo video:** A recorded demonstration under three minutes.

The rules permit open-source libraries, frameworks, public APIs, boilerplates and starter templates, but the work added during the event must be the team's own. Third-party material must be credited and have a compatible licence. AI coding tools used must be listed in the write-up. Repository history must reflect work beginning after the event opened; an old project passed off as new can disqualify the team.

**Amazon fast-track caution:** The rules state that at most ten opportunities may be put forward per hackathon. Ten is a ceiling, not a promise. Selection is discretionary and separate from prize selection. Eligible top projects from final-year (2027) and pre-final-year (2028) students may be referred for an Amazon University Talent Acquisition interview, subject to the detailed terms and available roles. An interview is not a job offer and candidates must clear Amazon's standard interview/evaluation process.

**Student verification wording conflict:** The Winter Hacks overview says student verification can be completed before or after submission. The detailed rules page says student status must be verified before the hackathon entered. Treat verification as mandatory and resolve the timing with WeMakeDevs/AWS support; do not assume a post-submission verification will preserve fast-track eligibility.

**Submission checklist (owner must verify):**
- [ ] Check in to Winter Hacks using the registered WeMakeDevs account.
- [ ] Confirm AWS Builder Center profile and university enrolment verification status.
- [ ] Confirm all team members qualify and have registered individually (team size 1-4).
- [ ] Ensure repository is public and commit history matches the event window.
- [ ] Ensure project was started after 17 Dec 2026, 8:00 AM IST.
- [ ] Upload a YouTube video set to public or unlisted; test while signed out.
- [ ] Keep the video shorter than three minutes.
- [ ] Complete the event submission form before the exact deadline shown in that form.
- [ ] Include a short write-up: problem, solution, build, AWS services, AI tools, third-party credits/licences, deployment/demo links.

**Official references:**
- Winter Hacks: https://www.wemakedevs.org/aws/winter
- Rules: https://www.wemakedevs.org/aws/winter/rules
- Announcing Winter Hacks: https://www.wemakedevs.org/blogs/announcing-winter-hacks

---

## 2. Product overview

### 2.1 Product name
**FrostLink - Winter Relief Coordination**

The hackathon prompt remains **Blanket Run**. FrostLink is the product name for the implementation.

### 2.2 Problem statement
Winter-relief drives often operate across several independent collection points, shelters and volunteers. Donation quantities change as goods arrive, shelters update their needs, and volunteers claim pickups. When these updates happen in parallel, a bundle may be promised to more than one volunteer or a shelter may be assigned more stock than is available. Manual spreadsheets, calls and messaging can make the current state difficult to trust.

### 2.3 Proposed solution
A responsive web application that maintains a shared, auditable view of:
- What winter goods are available at each collection point.
- What each shelter currently needs.
- Which volunteer has reserved which quantity.
- Which reservations are awaiting pickup, in transit, delivered or cancelled.
- Why an attempted claim was accepted or rejected.

FrostLink's defining feature is **safe concurrent allocation**. The backend, not the browser, is authoritative for inventory. Simultaneous or retried requests cannot create duplicate or over-allocated reservations.

### 2.4 Product principle
**Trust the committed state, not the last screen a user happened to load.** All inventory mutations must be server-authoritative, conditional, traceable and safe to retry.

---

## 3. Goals, non-goals and success measures

### 3.1 Goals
- Make winter-relief inventory and shelter demand understandable at a glance.
- Let an authenticated volunteer reserve available stock for a valid shelter request.
- Prevent overselling under concurrent claims.
- Prevent duplicate reservations when a client retries a request.
- Track the lifecycle of a reservation and maintain an audit trail.
- Make the core workflow usable on mobile and desktop.
- Demonstrate real AWS infrastructure in the working application and demo video.

### 3.2 Non-goals for the hackathon MVP
- Production-grade logistics or fleet routing.
- Cash donations, payments or ecommerce.
- AI-generated allocations or an AI chatbot.
- Real-time GPS tracking of volunteers.
- Offline mutation support. Offline mode may display cached read-only data, but claims require connectivity.
- Multi-region disaster recovery, complex tenancy billing or enterprise ERP integrations.
- Claiming verified NGO partnerships unless one has actually been obtained.

### 3.3 Product metrics and demo metrics
Use real measured values from the implemented system. Never invent impact statistics.

| Metric | MVP target / acceptance |
|---|---|
| Oversell prevention | 0 oversold units in automated concurrency tests |
| Concurrent reservation test | For 50 requests competing for 10 units, accepted quantity totals exactly 10 or less; remaining requests fail cleanly |
| Duplicate retry | Replaying the same idempotency key creates no second reservation or stock deduction |
| Inventory invariant | Available quantity is never negative and reserved + available equals total usable stock (excluding explicit damaged/quarantined stock) |
| Auditability | Every accepted state-changing action has actor, timestamp, entity, action and correlation/request ID |
| Core workflow | Collection point -> shelter demand -> volunteer reservation -> pickup -> delivered can be completed end-to-end |
| Responsive usability | Critical workflow works at 360px mobile width, 768px tablet width and 1280px desktop width |
| Video | All key claims visible in a YouTube demo under 3 minutes |

### 3.4 Impact reporting
The demo may report the number of sample blankets/jackets allocated or delivered in the seeded dataset, but label it **demo data**. Do not present simulated counts as real humanitarian impact. If no NGO or shelter has validated the product, state that this is a prototype designed for relief-drive coordinators and volunteers.

---

## 4. Users, roles and permissions

### 4.1 Collection coordinator
Creates and updates collection points, records donations, adjusts usable stock and quarantines damaged items.

### 4.2 Shelter coordinator
Creates and updates shelter requests, including item type, requested quantity, priority, due date and status. Can acknowledge deliveries.

### 4.3 Volunteer
Views open requests and eligible collection stock, reserves a quantity, records pickup and marks delivery complete. A volunteer can only modify their own active reservation unless a coordinator explicitly reassigns it.

### 4.4 Platform administrator
Seeds demo data, manages users/roles and resolves exceptional records. For the MVP, the administrator may be implemented as a coordinator role with additional permissions.

### 4.5 Role permissions matrix

| Action | Collection coordinator | Shelter coordinator | Volunteer | Admin |
|---|---:|---:|---:|---:|
| View active inventory and requests | Yes | Yes | Yes | Yes |
| Create/update collection stock | Yes | No | No | Yes |
| Create/update shelter demand | No | Yes | No | Yes |
| Create reservation | No (optional assist) | No | Yes | Yes |
| Mark pickup | No | No | Own reservation | Yes |
| Mark delivered | Acknowledge | Acknowledge | Own reservation | Yes |
| Cancel/release reservation | Own centre's reservations | Own shelter's requests (request cancellation flow) | Own unpicked reservation | Yes |
| View audit trail | Own centre | Own shelter | Own reservations | All |

Enforce permissions in backend resolvers/API handlers. Hiding a button is not authorization.

---

## 5. User journeys

### Journey A - register a donation
1. Collection coordinator signs in.
2. Opens Inventory and selects a collection point.
3. Adds item type (blanket/jacket), quantity, condition and notes.
4. System validates quantity and writes a stock movement/audit event.
5. Inventory list reflects the committed available quantity and update time.

### Journey B - publish a shelter need
1. Shelter coordinator signs in.
2. Creates a request for item type, quantity, priority and required-by date.
3. Request appears in the Open Needs list.
4. Coordinator can update quantity or close the request.
5. Every update increments a request version so stale reservation attempts can be detected.

### Journey C - reserve stock as a volunteer
1. Volunteer signs in on mobile or desktop.
2. Sees open shelter needs and collection points with eligible available stock.
3. Opens a request and chooses a collection point and quantity.
4. Reviews a confirmation summary: item, quantity, source, destination.
5. Taps **Reserve pickup** once.
6. Backend validates current stock, remaining shelter demand, role and request version, then commits the reservation transactionally.
7. UI displays a reservation reference and the new authoritative state.
8. If the stock changed first, UI shows a clear conflict message and refresh action; it never pretends the reservation succeeded.

### Journey D - pickup and delivery
1. Volunteer opens My Pickups.
2. Marks Reserved -> Picked up, recording timestamp and optional note.
3. On arrival, marks Picked up -> Delivered.
4. Shelter coordinator can acknowledge receipt.
5. System records each transition. Duplicate transition requests are idempotent or rejected as invalid state transitions.

### Journey E - cancellation/release
1. Volunteer cancels an unpicked reservation or coordinator initiates a reassignment.
2. Backend verifies current reservation state.
3. In a single transaction, reservation changes state and its reserved quantity is returned to available inventory / remaining demand is restored according to the reservation accounting model.
4. Repeated cancellation does not release the same quantity twice.
5. Audit event captures who cancelled and why.

### Journey F - concurrent claim demonstration
1. Seed one collection point with 10 usable blankets and one shelter needing at least 10.
2. Run 50 requests concurrently, each trying to reserve 1 blanket (or configure two visible volunteer sessions for a simple UI demonstration).
3. Backend uses conditional/transactional writes so only 10 total units can be allocated.
4. Show successful vs rejected request counts, final inventory, reservation list and audit events.
5. Explain that the test runs against the actual deployed API and DynamoDB table, not a hard-coded frontend animation.

---

## 6. Functional requirements

### FR-01 Authentication
- Users can sign in using Amazon Cognito through the chosen Amplify authentication integration.
- User profile contains stable user ID, display name, role and permitted organisation/collection/shelter scope.
- Backend derives actor identity from the verified token; never trust a client-supplied user ID.

**Acceptance:** Unauthenticated requests are rejected. A volunteer cannot call coordinator-only stock mutation endpoints directly.

### FR-02 Collection points
- Create, list and update collection points.
- Fields: ID, name, address/area, contact label (demo-safe), status, createdAt, updatedAt.
- A location map is optional. MVP may use a clear locality/address line and map link rather than spending time on complex maps.

### FR-03 Inventory and stock movements
- Track item type, usable quantity, reserved quantity, condition and collection point.
- Use integer quantities only.
- Damaged or quarantined goods are not claimable.
- Every addition, correction, reservation, release and write-off must create a stock movement/audit entry.
- Avoid allowing arbitrary silent overwrites of quantity.

**Acceptance:** Stock cannot be set below zero. A volunteer cannot claim damaged/quarantined stock.

### FR-04 Shelter requests
- Create and update requests for item type, quantity needed, priority and due date.
- Keep requested, fulfilled and remaining quantities distinguishable.
- Use a monotonically increasing version (or equivalent conditional state) on updates.
- Closed requests cannot accept new reservations.

**Acceptance:** A stale request version or closed request causes a clear conflict response.

### FR-05 Smart availability view
- Show compatible collection stock for each shelter request.
- Display available quantity, distance only if reliable coordinates exist, and freshness timestamp.
- Do not label an uncomputed match as “AI optimized”. The initial allocation can be deterministic: item type + usable stock + open demand + optional proximity.

### FR-06 Reservation transaction (critical)
- Reservation request contains item/stock key, shelter request key, quantity, idempotency key and expected versions.
- Backend verifies actor permission, stock availability, shelter remaining demand, request status and current versions.
- Backend commits related updates atomically using DynamoDB transactions or a carefully designed conditional-write pattern.
- Reservation has a unique ID and immutable reference code.
- On contention, return HTTP 409 (or equivalent conflict result) with a safe message and current-state refresh instruction.
- On insufficient stock/demand, reject without partial writes.
- Store an idempotency record or deduplication key to prevent double application after timeouts/retries.
- Do not rely only on a frontend disabled state, client-side locks, or a read-then-write without a condition.

**Acceptance:** With 50 concurrent requests each asking for one unit from stock of 10, accepted quantity must not exceed 10. No negative stock and no duplicate reservation from retrying a request ID.

### FR-07 Reservation state machine
Allowed transitions:
- `RESERVED -> PICKED_UP`
- `RESERVED -> CANCELLED` (releases reserved quantity exactly once)
- `PICKED_UP -> DELIVERED`
- `PICKED_UP -> ISSUE_REPORTED` (optional; coordinator resolves)
- `ISSUE_REPORTED -> DELIVERED` or `CANCELLED/REASSIGNED` only with explicit admin/coordinator action and accounting logic.

Disallow direct `RESERVED -> DELIVERED` unless the product explicitly records pickup and delivery as a single verified operation. Every transition uses a conditional update on expected status/version.

### FR-08 Reassignment and changing shelter demand
- If demand changes before pickup, flag affected reservations and require explicit confirmation before reducing/releasing allocated quantities.
- If volunteer is already in transit, do not silently change the destination or quantity. Create an issue/reassignment task for a coordinator.
- Reassignment must atomically release the old allocation and establish the new one, or leave the old state intact if the new allocation cannot be committed.

### FR-09 Audit trail
Record at minimum: event ID, entity type/ID, action, actor ID/role, UTC timestamp, previous state/version, new state/version, quantity delta, request/correlation ID and reason where relevant.

### FR-10 Notifications (post-core)
- Optional SNS/email notifications for reservation accepted, pickup and delivery events.
- Notifications are asynchronous and must not determine whether a reservation succeeded.
- Avoid sending duplicate notifications for retried requests; use event IDs/deduplication.

### FR-11 Dashboard and filters
- Collection coordinator: available/reserved/damaged stock, low-stock indicator, recent movements.
- Shelter coordinator: open/fulfilled needs, incoming reservations, delivered quantity.
- Volunteer: My Pickups with status and next action.
- Filters for item, location, status and priority. Keep charts minimal; tables/lists are more useful for operations.

### FR-12 Demo data and reset
- Seed a clearly labelled demo scenario with at least two collection points, two shelters, blankets and jackets, and multiple volunteer users.
- Provide a deterministic reset/seed script for repeatable recording.
- Do not represent demo organisations as real partners.

---

## 7. Core business rules and invariants

1. All inventory quantity changes are integer-valued.
2. Available quantity must never be negative.
3. A reservation may consume only usable, unreserved stock.
4. Total reserved quantity against a shelter request may not exceed its current remaining demand, unless an explicitly modelled overage is approved.
5. Every accepted reservation must be linked to one collection point, one shelter request, one item type and one volunteer/actor.
6. A retry with the same idempotency key must not create a second effect.
7. A reservation can be released only once.
8. State transitions must validate the expected current state/version.
9. The backend is the source of truth. UI values are snapshots and may be stale.
10. Every successful state mutation creates an auditable event.
11. Notifications are side effects after commit, never part of the source-of-truth transaction.
12. A transaction failure must not partially update stock, demand or reservation records.

**Recommended accounting model:** Maintain stock at each collection point as `totalUsable`, `available`, and `reserved`. Maintain shelter demand as `requested`, `fulfilled`, `reservedIncoming`, and `remainingUnallocated`. Define and enforce the exact transition deltas in one domain service so multiple API handlers cannot implement different arithmetic.

---

## 8. AWS architecture and technology decisions

### 8.1 Recommended stack

| Layer | Recommendation | Reason |
|---|---|---|
| Frontend | React + TypeScript + Tailwind CSS (Vite acceptable) | Fast implementation, reusable responsive components |
| Hosting | AWS Amplify Hosting | AWS-hosted frontend with simple deployment |
| Authentication | Amazon Cognito via Amplify Auth | Managed sign-in and identity tokens |
| API | Amazon API Gateway HTTP API + AWS Lambda | Simple explicit REST contract and server-side validation |
| Compute | AWS Lambda (TypeScript/Node.js or Python; choose one) | Domain logic, transaction handling |
| Database | Amazon DynamoDB | Conditional writes and transactions for authoritative inventory |
| Observability | Amazon CloudWatch Logs and metrics | Demonstrate actual backend operation and diagnose failures |
| Notifications | Amazon SNS or SES (optional) | Asynchronous reservation/delivery alerts after core is proven |
| Workflow scheduling | EventBridge (optional) | Reminders/expiry jobs only if time remains |

**Avoid architecture sprawl.** Do not use AppSync and API Gateway simultaneously unless there is a clear need. Pick one API approach. The default recommendation here is API Gateway + Lambda + DynamoDB because the reservation transaction and error semantics are explicit and easy to test.

### 8.2 Architecture diagram

```text
Desktop / Tablet / Mobile Browser
             |
             v
      AWS Amplify Hosting
             |
             +-------------------------+
             |                         |
             v                         v
      Cognito Auth                React App
             |                         |
             +---------- JWT ----------+
                        |
                        v
             API Gateway (HTTP API)
                        |
                        v
                Lambda API layer
             /          |           \
            /           |            \
           v            v             v
    Inventory      Reservation    Delivery / Audit
    handlers       domain service  handlers
           \            |             /
            \           |            /
             +----------+-----------+
                        |
                        v
                 Amazon DynamoDB
      (stock, shelter requests, reservations,
       idempotency keys, audit/stock movements)
                        |
            post-commit domain events
                        |
               SNS / CloudWatch
                (optional alerts)
```

### 8.3 Reservation transaction pseudocode

```ts
async function reserveStock(input, actor) {
  // 1. Authenticate from verified Cognito claims and authorize actor.
  // 2. Validate positive integer quantity and idempotency key.
  // 3. Read current stock/request as needed for validation and response.
  // 4. Create a DynamoDB TransactWriteItems request:
  //    a. Condition stock.available >= input.quantity AND stock.version = expectedStockVersion
  //    b. Update stock: available -= quantity, reserved += quantity, version += 1
  //    c. Condition request.status = OPEN AND request.remainingUnallocated >= quantity
  //       AND request.version = expectedRequestVersion
  //    d. Update request reservation accounting and version
  //    e. Put reservation with unique reservationId and idempotency key condition attribute_not_exists
  //    f. Put stock movement/audit event with unique eventId
  // 5. Commit transaction.
  // 6. If transaction cancelled due to conditions, return a conflict/insufficient availability response.
  // 7. Publish optional notification only after successful commit.
}
```

Implementation notes:
- Use a deterministic idempotency record keyed by authenticated actor + idempotency key, with a request-body hash. If the same key is reused with a different payload, reject it.
- DynamoDB transaction client request tokens may assist short-window retries, but retain your own idempotency record for longer-lived deduplication.
- Do not assume the UI's prior stock read is current.
- Avoid updating the same DynamoDB item twice within one transaction; design the item/ledger model so each item has one operation per transaction.
- Make cancellation and delivery transitions transactional too.
- Capture and return a correlation ID so the demo can connect UI actions to CloudWatch logs.

### 8.4 Suggested DynamoDB entities (single-table option)

The exact key design may be simplified for the hackathon, but preserve atomicity and clear access patterns.

| Entity | PK | SK | Important attributes |
|---|---|---|---|
| Collection point | `POINT#<pointId>` | `META` | name, address, status |
| Inventory | `POINT#<pointId>` | `STOCK#<itemType>` | totalUsable, available, reserved, damaged, version, updatedAt |
| Shelter | `SHELTER#<shelterId>` | `META` | name, address, status |
| Shelter request | `SHELTER#<shelterId>` | `REQUEST#<requestId>` | itemType, requested, fulfilled, reservedIncoming, remainingUnallocated, priority, status, version |
| Reservation | `RESERVATION#<reservationId>` | `META` | pointId, shelterId, requestId, volunteerId, itemType, quantity, status, version, createdAt |
| Idempotency | `IDEMP#<actorId>` | `<idempotencyKey>` | requestHash, reservationId, responseStatus, createdAt, expiresAt |
| Stock movement/audit | `ENTITY#<entityId>` | `EVENT#<ISO8601>#<eventId>` | actorId, action, delta, previousVersion, newVersion, correlationId |

Secondary indexes may be added for list views, e.g. open shelter requests by status/priority and volunteer reservations by volunteer/status. Do not add indexes without a demonstrated query requirement.

### 8.5 API contract (MVP)

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/me` | Authenticated profile and role |
| GET | `/api/points` | List collection points |
| POST | `/api/points` | Create collection point (coordinator/admin) |
| GET | `/api/points/{pointId}/inventory` | Get inventory and freshness |
| POST | `/api/points/{pointId}/stock-movements` | Add/correct/quarantine stock |
| GET | `/api/shelter-requests?status=open` | List open demand |
| POST | `/api/shelter-requests` | Create shelter request |
| PATCH | `/api/shelter-requests/{requestId}` | Update request with expected version |
| POST | `/api/reservations` | Atomically reserve inventory; require `Idempotency-Key` |
| GET | `/api/reservations/{reservationId}` | Read reservation |
| GET | `/api/me/reservations` | Volunteer pickup list |
| POST | `/api/reservations/{id}/pickup` | Mark picked up with expected status/version |
| POST | `/api/reservations/{id}/delivery` | Mark delivered |
| POST | `/api/reservations/{id}/cancel` | Cancel/release before pickup |
| GET | `/api/audit?entityId=...` | Read permitted audit trail |
| POST | `/api/demo/reset` | Reset demo data; admin-only, disabled in production |

**Response convention:**
- `201` created/committed.
- `200` successful read/transition.
- `400` invalid input.
- `401` unauthenticated.
- `403` unauthorized.
- `404` entity not found.
- `409` stock/request/version/idempotency conflict.
- `500` unexpected server failure with a safe public message and correlation ID.

Example conflict response:

```json
{
  "error": "RESERVATION_CONFLICT",
  "message": "The available quantity changed before this reservation could be completed.",
  "correlationId": "req_demo_123",
  "refreshRequired": true
}
```

---

## 9. UI/UX direction and visual design system

### 9.1 Art direction
Design FrostLink as a **calm, credible field-operations product**. It should feel like a well-designed logistics console with warmth, not a generic charity landing page and not a flashy AI dashboard.

Visual qualities:
- Human, practical, calm, trustworthy.
- Clear operational hierarchy: stock, demand, reservation state and next action.
- Strong contrast and legible numbers.
- Restrained warm accent inspired by winter relief, balanced with deep evergreen/navy and neutral surfaces.
- Use real project-specific icons and illustrations sparingly. Avoid decorative gradients, floating blobs, excessive glassmorphism and meaningless metric cards.

### 9.2 Design tokens (starting point; validate with UI/UX Pro Max)

| Token | Value / intent |
|---|---|
| App background | `#F5F7F5` soft neutral |
| Surface | `#FFFFFF` |
| Primary ink | `#182824` deep evergreen charcoal |
| Primary action | `#176B55` forest green |
| Primary hover | `#105541` |
| Warm accent | `#D97745` muted winter amber/rust |
| Secondary text | `#586762` |
| Border | `#DCE4DF` |
| Success | `#18794E` |
| Warning | `#9A5B13` |
| Danger | `#B42318` |
| Font | Inter / system sans (one coherent family) |
| Data numerals | Tabular numerals for quantities and IDs |
| Radius | 8-12px controls/cards; 14-16px larger panels; avoid pill-everything |
| Spacing | 4px base scale; most layout gaps 8/12/16/24/32px |
| Focus ring | 2px visible high-contrast outline |

Do not rely on color alone for status. Pair status colors with text and icon/shape. Check text and control contrast against WCAG AA where practical.

### 9.3 Responsive breakpoints
Use these as design targets, not rigid device detection rules:

| Layout | Width | Behaviour |
|---|---:|---|
| Small mobile | 320-479px | Single column, compact header, bottom navigation for volunteer, cards instead of wide tables |
| Large mobile | 480-767px | Single column, optional two-column stat strip, filter drawer |
| Tablet | 768-1023px | Collapsible sidebar or top nav, two-column dashboard, table becomes horizontally scrollable only when necessary |
| Desktop | 1024-1439px | Fixed left navigation, main content plus optional right detail panel |
| Wide desktop | 1440px+ | Content max-width around 1440px; do not stretch reading/table content indefinitely |

**Minimum viewport QA:** 360 x 800, 390 x 844, 768 x 1024, 1280 x 800, 1440 x 900. Support keyboard navigation and visible focus. Respect reduced-motion preferences.

### 9.4 Layout representation - desktop coordinator dashboard

```text
+------------------------------------------------------------------------------+
| FrostLink  /  Relief operations            Search       Notifications  User |
+--------------+---------------------------------------------------------------+
| Overview     |  Good morning, Coordinator                                   |
| Inventory    |  [Available stock] [Open needs] [Reserved] [Deliveries today]  |
| Shelter needs|                                                               |
| Reservations|  INVENTORY OVERVIEW                      OPEN SHELTER NEEDS    |
| Deliveries   |  +------------------------------+       +------------------+  |
| Collection   |  | Item / Collection point     |       | Shelter          |  |
| points       |  | Blanket  Central Hub  42     |       | Blankets  18     |  |
| Volunteers   |  | Jacket   South Hub    16     |       | Jackets   12     |  |
| Audit trail  |  | Blanket  East Hub      9     |       | Priority / due   |  |
| Settings     |  +------------------------------+       +------------------+  |
|              |                                                               |
|              |  RECENT STOCK MOVEMENTS / RESERVATIONS                        |
|              |  Time       Action            Location       Actor    Status  |
+--------------+---------------------------------------------------------------+
```

### 9.5 Layout representation - volunteer mobile flow

```text
+------------------------------+
| FrostLink             Profile|
|                              |
| Open winter requests         |
| Find a pickup near you       |
|                              |
| +--------------------------+ |
| | SHELTER NEED             | |
| | Blankets                 | |
| | 12 still needed          | |
| | Priority: High           | |
| | Due: 20 Dec              | |
| |                          | |
| | Collection: Central Hub  | |
| | Available: 18            | |
| |                          | |
| | Quantity   [ - ]  3 [ + ]| |
| |                          | |
| | [ Reserve pickup ]       | |
| +--------------------------+ |
|                              |
| Explore  My Pickups  Account |
+------------------------------+
```

### 9.6 Layout representation - reservation confirmation and conflict

```text
SUCCESS                              CONFLICT
+------------------------------+     +------------------------------+
| [OK] Reservation confirmed      |     | ! Stock just changed        |
|                              |     |                              |
| FR-000128                    |     | Another volunteer reserved  |
| 3 blankets                   |     | this stock first.           |
| Central Hub -> Shelter A     |     |                              |
| Status: RESERVED             |     | No stock was deducted by     |
|                              |     | your failed request.         |
| [ View pickup ]              |     | [ Refresh availability ]     |
+------------------------------+     +------------------------------+
```

### 9.7 Required screens

| Screen | Purpose | Key components |
|---|---|---|
| Landing / sign-in | Explain product and authenticate | Clear value statement, role-aware login, concise demo disclaimer |
| Role onboarding | Enter the correct workspace | Name, role, assigned collection/shelter scope |
| Coordinator overview | See operational state | Summary strip, inventory table, open demands, recent movements |
| Inventory | Maintain stock | Collection point selector, item rows, condition, add-stock action, movement history |
| Shelter requests | Manage demand | Request list, priority, due date, fulfilment progress, create/edit drawer |
| Volunteer explore | Find eligible work | Open needs, source inventory, quantity selector, reserve CTA |
| My pickups | Manage assignments | Status, pickup/delivery actions, reference ID, destination details |
| Reservation detail | See complete record | Source, destination, quantity, timeline, audit events |
| Audit trail | Demonstrate accountability | Filterable immutable-style event list |
| Admin/demo controls | Reset seeded data | Confirmed reset action, environment indicator; hidden from non-admin users |

### 9.8 UX interaction requirements
- Every button has a real action and loading state.
- Disable repeat submission while a request is in flight, but do not treat UI disabling as concurrency control.
- After a successful mutation, update only from the server response or refetch authoritative state.
- On conflict, show a clear explanation and refresh action; do not use alarming generic error copy.
- Confirm irreversible actions such as cancellation or stock write-off.
- Keep forms short and validate inline.
- Empty states explain what is missing and how to create it.
- Use skeletons for loading and meaningful error/retry states.
- On mobile, primary action stays visible without obscuring content; avoid sticky bars that cover the final form field.
- Tables on narrow screens transform into labelled stacked rows/cards; do not shrink text until unreadable.

---

## 10. Frontend implementation guidance

### 10.1 Recommended frontend stack
- React + TypeScript + Vite.
- Tailwind CSS with CSS variables/design tokens.
- React Router (or the framework's existing router if one is selected).
- TanStack Query or a similarly clear server-state library for API caching/refetching.
- React Hook Form + Zod (optional) for validated forms.
- Lucide icons, used consistently and sparingly.

Use the stack already chosen by the team if the repository has a working baseline. Do not switch frameworks late in the event.

### 10.2 Suggested folder structure

```text
src/
  app/
    App.tsx
    router.tsx
    providers.tsx
  components/
    layout/        AppShell, Sidebar, MobileNav, PageHeader
    ui/            Button, Badge, Dialog, Input, Select, Table, EmptyState
    feedback/      Toast, InlineError, Skeleton, LoadingButton
  features/
    auth/
    dashboard/
    inventory/
    shelter-requests/
    reservations/
    deliveries/
    audit/
  lib/
    api-client.ts
    auth.ts
    query-client.ts
    format.ts
  styles/
    tokens.css
    globals.css
  types/
    api.ts
    domain.ts
```

### 10.3 Frontend quality gates
- TypeScript strict mode enabled.
- No `any` for core reservation/domain payloads.
- API client centralises auth token, correlation ID and error parsing.
- Reservation mutation generates an idempotency key once per intentional user action and reuses it across retries of that action.
- A new intentional reservation attempt gets a new idempotency key.
- Do not optimistically decrement stock before server success. If optimistic UI is used elsewhere, rollback on failure.
- Every route has loading, empty, error and permission-denied states.
- Test forms and main flows with keyboard and screen reader labels.

---

## 11. Antigravity agent operating instructions

This section is designed to be copied into the project repository as agent instructions. It is binding project guidance for any Antigravity agent working on FrostLink.

### 11.1 Design skill strategy
Use the following tools selectively. They are complementary, not five mandatory layers to run on every prompt.

**Primary design system: UI/UX Pro Max**  
Repository: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill  
Purpose: generate a deliberate design system, layout and component direction before UI implementation. The repository documents its CLI and Antigravity integration. Follow the current upstream installation guide and inspect the generated output before accepting it.

**Primary visual critique: Impeccable**  
Repository: https://github.com/pbakaus/impeccable  
Purpose: critique, audit, polish, harden and adapt an existing interface. The current README documents `npx impeccable install`, then `/impeccable init`; it lists Google Antigravity among supported tools. Use critique/audit on key flows after implementation.

**Optional art-direction skill: Taste Skill**  
Repository: https://github.com/Leonxlnx/taste-skill  
Purpose: bring a distinct visual point of view, layout direction and browser-based checks. Use selectively for landing/overview art direction, not as a reason to redesign every operational screen.

**Optional anti-generic rules: anti-slop**  
Repository: https://github.com/miqdadbadjuber/anti-slop  
Purpose: rules against generic AI-generated UI/copy/code and a review report. The README describes it as a rulebook/filter, not a source of visual direction; it expects a project-specific DESIGN.md. Use it together with this PRD/design tokens rather than expecting it to design the product.

**Selective catalog only: Agentic Awesome Skills**  
Repository: https://github.com/sickn33/agentic-awesome-skills  
Purpose: large skill catalogue. Do not install or load the entire catalogue. Select only a relevant skill such as design-taste-frontend if needed, and check its current compatibility/instructions.

**Recommended order:**
1. Read this PRD and inspect the repository.
2. Use UI/UX Pro Max once to propose design tokens and screen patterns.
3. Save approved choices into `DESIGN.md` and `PRODUCT.md`.
4. Install Impeccable and run its project initialisation.
5. Add anti-slop rules as guardrails if compatible with the project setup.
6. Optionally use Taste Skill for a focused art-direction pass.
7. Implement one screen at a time; use browser screenshots and responsive inspection.
8. Run critique/audit after each coherent UI milestone and fix the highest-impact findings.

**Do not run all design skills simultaneously or allow conflicting instructions.** This PRD and the approved `DESIGN.md` are the source of truth. If skill output conflicts with product requirements, follow the PRD.

### 11.2 Antigravity project rules - copy into `.agents/rules/frostlink.md`

```markdown
# FrostLink Product and Engineering Rules

## Source of truth
- Read `PRD.md` and `DESIGN.md` before implementation.
- The PRD defines scope, roles, flows, acceptance criteria and responsive behaviour.
- Do not invent features, partners, user counts, impact metrics, or AWS integrations.

## Product scope
- Build Blanket Run as FrostLink: winter donation inventory, shelter demand, volunteer reservations and delivery tracking.
- Prioritise the end-to-end reservation workflow and concurrency correctness.
- Do not add AI chat, payments, complex routing or unrelated dashboards unless explicitly requested.

## Engineering correctness
- Backend is authoritative for inventory and reservation state.
- Never implement concurrency protection only in the UI.
- Use DynamoDB transactions/conditional writes for stock, demand and reservation mutations.
- Validate actor identity and permissions on the backend.
- Use idempotency keys for reservation and cancellation commands.
- Every state transition validates the expected current state/version.
- Never decrement inventory optimistically before a successful server commit.
- Return structured 409 conflicts for stale stock, insufficient stock or changed shelter demand.
- Record auditable state-changing events and correlation IDs.
- Keep secrets out of source control and browser bundles.

## UI quality
- Follow the approved design tokens and art direction in `DESIGN.md`.
- No generic AI SaaS templates, fake metrics, meaningless gradients, excessive glassmorphism, gratuitous pill controls or decorative card nesting.
- Prefer clear operational hierarchy, restrained colour, strong typography and accessible contrast.
- Every control must work. No placeholder buttons in delivered flows.
- Provide loading, empty, error, success and permission-denied states.
- Use status labels plus icons/text; never colour alone.
- Test mobile widths 360px and 390px, tablet 768px, desktop 1280px and 1440px.
- Tables must transform into readable mobile cards or a justified responsive layout.
- Respect keyboard navigation, focus visibility and reduced motion.

## Implementation workflow
1. Inspect the existing codebase before changing dependencies or architecture.
2. Make a short implementation plan and identify files to change.
3. Implement one complete vertical slice at a time.
4. Add or update tests for every domain rule and critical state transition.
5. Run lint, type-check, tests and build after each milestone.
6. Run the app and inspect actual browser screenshots at all target viewports.
7. Use `/impeccable critique` and `/impeccable audit` (or equivalent installed commands) on the important screens; resolve P0/P1 findings.
8. Report what was verified and what remains incomplete. Never claim tests or deployment succeeded without running them.

## Completion gate
- Reservation concurrency test proves no oversell.
- Duplicate retry test proves idempotency.
- Cancellation cannot release stock twice.
- Role-based access is tested server-side.
- All core user journeys work from the UI.
- No dead buttons, fake metrics or broken responsive layouts.
- README documents setup, architecture, AWS services, test commands, AI tools and credits/licences.
```

### 11.3 UI anti-slop acceptance checklist
- [ ] No default gradient hero with generic “Empowering communities with AI” copy.
- [ ] No invented user/impact/throughput metrics.
- [ ] No decorative chart that does not support an actual workflow.
- [ ] No same-sized grid of meaningless cards on every page.
- [ ] Buttons have verbs that describe the action: “Reserve pickup”, “Add stock”, “Mark delivered”.
- [ ] Empty, conflict and success states are designed deliberately.
- [ ] Design uses real inventory/request labels and realistic demo records.
- [ ] Visual design is coherent across coordinator, shelter and volunteer roles.
- [ ] Browser screenshot review completed on mobile, tablet and desktop.

### 11.4 Installation references and commands
Use the repositories' current README/install instructions at implementation time. The following references were checked for this PRD:

- UI/UX Pro Max: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- Impeccable: https://github.com/pbakaus/impeccable
- Taste Skill: https://github.com/Leonxlnx/taste-skill
- anti-slop: https://github.com/miqdadbadjuber/anti-slop
- Agentic Awesome Skills: https://github.com/sickn33/agentic-awesome-skills

Example commands documented by the respective repositories include:

```bash
# UI/UX Pro Max - follow its current README for Antigravity setup
npm install -g ui-ux-pro-max-cli
uipro init --ai antigravity

# Impeccable - install in the project and initialise in the agent
npx impeccable install
# Then run inside Antigravity: /impeccable init

# Taste Skill - selective installation example from its README
npx skills add Leonxlnx/taste-skill --skill design-taste-frontend
```

Before executing third-party installers, inspect the repo, package scripts, permissions and installation output. Pin versions where practical; do not pipe remote scripts directly into a shell without review. Record installed skill versions/commits in project notes.

---

## 12. Testing strategy

### 12.1 Unit tests
- Quantity validation (positive integer only).
- Stock available/reserved arithmetic.
- Shelter request remaining-demand arithmetic.
- Allowed and forbidden reservation state transitions.
- Role permission rules.
- Idempotency key and request hash handling.

### 12.2 Integration tests against a test DynamoDB table/local emulator
- Successful reservation updates stock, request and reservation together.
- Insufficient stock rejects without partial mutation.
- Insufficient remaining shelter demand rejects without partial mutation.
- Stale stock version rejects.
- Stale request version rejects.
- Duplicate idempotency key returns the original result without applying another decrement.
- Same idempotency key with different body is rejected.
- Cancellation releases quantity exactly once.
- Delivery transition cannot occur before pickup.

### 12.3 Concurrency test (release blocker)
Test scenario:
- Seed 10 available blankets at Point A.
- Create a valid shelter request for at least 10 blankets.
- Fire 50 concurrent reservation requests for one blanket each, each with a unique idempotency key and unique volunteer identity.
- Assert accepted total quantity = 10.
- Assert inventory available = 0 and reserved = 10.
- Assert exactly 10 reservation records exist.
- Assert no negative values or partial request/stock mismatch.
- Repeat multiple times and report the actual run count and results.

Also test duplicate retry separately by issuing the same key/payload more than once and asserting one reservation effect.

### 12.4 End-to-end tests
- Coordinator adds stock.
- Shelter coordinator creates a need.
- Volunteer reserves a quantity.
- Another volunteer attempts to over-claim and sees conflict.
- First volunteer marks pickup and delivery.
- Shelter demand fulfilment updates correctly.
- Audit trail shows each action.

### 12.5 Security and privacy checks
- No credentials, private contact data or secrets in demo seed.
- Role enforcement occurs at the API layer.
- Users see only permitted organisation/shelter data.
- Input validation and safe error messages prevent accidental data disclosure.
- Avoid logging tokens, full contact details or sensitive user content.

---

## 13. Delivery plan and milestones

The Winter Hacks event window is 17-20 December 2026. The event submission deadline is midnight IST on 20 December; use the exact form deadline as authoritative. This plan assumes a compressed hackathon build and should be adjusted to the actual remaining time.

### Milestone 1 - foundation
- Repository created during event window.
- React shell and approved design tokens.
- AWS environment and deploy path set up.
- Cognito authentication or a clearly controlled demo auth if AWS integration is still being configured (do not claim Cognito if not used).
- DynamoDB table and API health endpoint.

### Milestone 2 - vertical slice
- Seed collection point, inventory and shelter request.
- Volunteer sees eligible request and source stock.
- Reservation endpoint commits atomic transaction.
- Success and conflict states work in the UI.

### Milestone 3 - reliability
- Idempotency.
- Cancellation/release.
- State transitions.
- Audit trail.
- 50-request concurrent test and duplicate retry test.

### Milestone 4 - UX and deployment
- Coordinator inventory screen.
- Shelter demand screen.
- Volunteer mobile flow.
- Responsive QA and browser screenshots.
- Deploy to Amplify and test production API.

### Milestone 5 - submission
- README and architecture diagram.
- Short write-up with honest AWS service list and AI tool credits.
- Record demo under three minutes.
- Check public repository, YouTube link and event submission form.
- Verify every statement in the write-up is visible in code/demo or supported by test output.

---

## 14. Three-minute judge demo plan

**Target length:** 2:40-2:55, leaving a safety margin under the three-minute limit.

| Time | Visual | Spoken message |
|---|---|---|
| 0:00-0:15 | FrostLink dashboard and winter-relief scenario | “Winter-relief drives coordinate stock across collection points, shelters and volunteers. A wrong reservation can leave a shelter without the goods it was promised.” |
| 0:15-0:40 | Coordinator adds 10 blankets; shelter request shows 10 needed | “FrostLink gives all three roles one shared, auditable workflow.” |
| 0:40-1:05 | Volunteer reserves 3 blankets; show reference and updated stock/demand | “A volunteer can reserve stock for a specific shelter. The UI displays the committed server result.” |
| 1:05-1:45 | Run the 50 concurrent requests for 10 stock units; show test output | “The difficult part is concurrency. Fifty simultaneous requests compete for ten blankets. The backend accepts only the valid quantity; the rest fail safely. Inventory never goes negative.” |
| 1:45-2:10 | Show a rejected conflict and the inventory state | “This is not a disabled button or a frontend trick. The transaction is enforced by DynamoDB conditions/transactions.” |
| 2:10-2:35 | Show CloudWatch logs and architecture/AWS console with non-sensitive details | “The web app is hosted on Amplify, authenticated through Cognito, and its API runs on API Gateway and Lambda with DynamoDB as the source of truth.” Only name services actually used. |
| 2:35-2:50 | Mark pickup/delivery; show audit timeline and repo link | “Every reservation transition is traceable. FrostLink makes winter-relief allocation more dependable.” |

**Recording rules:**
- Record the actual deployed application.
- Show actual AWS console/service evidence or a truthful architecture view tied to the deployed resources.
- Show the real concurrency test output; do not animate fake accepted/rejected results.
- No fake stats, synthetic partner logos or unsupported claims.
- Keep cursor movements purposeful and text readable.
- Upload as YouTube public or unlisted and test the link in a signed-out browser.

---

## 15. Repository and submission package

Recommended repository layout:

```text
frostlink/
  README.md
  PRD.md
  DESIGN.md
  .agents/
    rules/
      frostlink.md
  docs/
    architecture.md
    api-contract.md
    demo-script.md
    test-results.md
    third-party-credits.md
  frontend/
  backend/
  infra/
  tests/
    unit/
    integration/
    concurrency/
```

README must include:
- Project problem and target users.
- MVP features and screenshots.
- Public deployment URL (if deployed).
- Architecture diagram and AWS services actually used.
- Environment setup and run instructions.
- Test commands and concurrency test results.
- Known limitations.
- AI coding tools used.
- Third-party libraries, sources and licence credits.
- Demo video URL.

Short write-up should be easy to skim: **Problem -> What we built -> What is technically hard -> How AWS is used -> Evidence/results -> Limitations -> Links.**

---

## 16. Risks and mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| Concurrent claims oversell stock | Critical | DynamoDB transactions/conditions; concurrency test is a release blocker |
| Retry duplicates a reservation | High | Persisted idempotency key and request hash |
| UI shows stale stock | High | Server-authoritative mutation; conflict response and refetch |
| Role permission bypass | High | Enforce roles and scope inside every backend handler |
| Demand update invalidates reservation | High | Versioned requests; explicit review/reassignment workflow |
| Too many AWS services dilute execution | Medium | One API style, one compute layer, one database; add optional services only after core works |
| Design becomes generic or cluttered | Medium | Design tokens, UI/UX skill workflow, anti-slop rules and actual screenshot review |
| Map integration consumes time | Medium | Use location labels first; map is optional |
| Demo data misrepresented as real impact | High | Label all seed data as simulated; no invented NGO partnership |
| Event deadline or verification misread | Critical | Check official page and submission form; verify student status and registration with organisers |

---

## 17. Definition of Done

FrostLink is ready to submit when all applicable items below are true:

### Product
- [ ] Collection point inventory can be created and viewed.
- [ ] Shelter demand can be created and updated.
- [ ] Volunteer can reserve stock for a shelter request.
- [ ] Pickup and delivery transitions work.
- [ ] Conflict and error states are understandable.

### Engineering
- [ ] DynamoDB is the source of truth for stock/reservation state.
- [ ] 50 concurrent claims cannot oversell stock.
- [ ] Duplicate retries do not duplicate a reservation.
- [ ] Cancellation cannot release stock twice.
- [ ] Server-side authorization is tested.
- [ ] Audit trail records state-changing events.
- [ ] Lint/typecheck/tests/build pass; failures are disclosed.

### AWS
- [ ] At least one meaningful AWS service is genuinely used; recommended architecture uses Amplify, Cognito, API Gateway, Lambda and DynamoDB as implemented.
- [ ] Deployed service/resource names match the write-up.
- [ ] The demo video visibly shows AWS usage.
- [ ] No credentials or secrets are committed.

### Design
- [ ] Critical workflows work at 360px, 390px, 768px, 1280px and 1440px.
- [ ] Keyboard focus and contrast are usable.
- [ ] Loading, empty, error, success and conflict states exist.
- [ ] No fake metrics, dead buttons or placeholder interactions remain in the demonstrated flow.
- [ ] Antigravity visual critique/audit findings have been reviewed and material issues fixed.

### Submission
- [ ] Public repository.
- [ ] YouTube demo video under 3 minutes, public/unlisted and link tested signed out.
- [ ] Short write-up.
- [ ] AI tools and third-party credits/licences listed.
- [ ] Submission form completed before deadline.
- [ ] Student eligibility/verification checked against current rules.

---

## 18. Assumptions and decisions to confirm

1. Project is a new implementation started within the hackathon window; no old project code will be repackaged as new.
2. MVP will use simulated collection points and shelter needs unless a real organisation validates the workflow.
3. React + TypeScript + Tailwind is the suggested frontend; use an existing working stack if already established.
4. API Gateway + Lambda + DynamoDB is the default backend recommendation. Avoid adding AppSync unless the team already has it working.
5. AWS service usage in the final submission must describe what is actually deployed, not the planned architecture.
6. The actual event submission form is authoritative for the precise closing time and required fields.
7. Confirm student verification timing with WeMakeDevs because the overview and rules pages have differed in their wording.

---

## 19. Official and tooling references

### Hackathon
- Winter Hacks overview and judging criteria: https://www.wemakedevs.org/aws/winter
- Winter Hacks rules: https://www.wemakedevs.org/aws/winter/rules
- Winter Hacks announcement: https://www.wemakedevs.org/blogs/announcing-winter-hacks

### AWS technical references
- DynamoDB transactions: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transactions.html
- DynamoDB condition expressions: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Expressions.ConditionExpressions.html
- DynamoDB idempotency/client request token: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html
- Amazon Cognito: https://docs.aws.amazon.com/cognito/
- AWS Amplify: https://docs.amplify.aws/
- API Gateway HTTP APIs: https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api.html
- AWS Lambda: https://docs.aws.amazon.com/lambda/latest/dg/welcome.html
- CloudWatch: https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/WhatIsCloudWatch.html

### Antigravity design skills (GitHub repositories)
- UI/UX Pro Max: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- Impeccable: https://github.com/pbakaus/impeccable
- Taste Skill: https://github.com/Leonxlnx/taste-skill
- anti-slop: https://github.com/miqdadbadjuber/anti-slop
- Agentic Awesome Skills: https://github.com/sickn33/agentic-awesome-skills

**Research note:** Repository READMEs and official event pages were checked while preparing this PRD. Skill repositories evolve; always follow the current upstream installation and compatibility documentation before running installers. This PRD does not claim that any skill is installed automatically.

---

**End of PRD**
