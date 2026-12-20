# FrostLink Design System (`DESIGN.md`)

**Product:** FrostLink — Winter Relief Coordination  
**Aesthetic direction:** Calm, credible field-operations logistics console with a warm humanitarian identity.  
**Anti-patterns rejected:** Generic charity landing templates, flashy AI SaaS gradients, glassmorphism, pill-everything controls, decorative charts, nested card boxes, fake metrics, emoji UI icons.

---

## 1. Colour System

Combining the winter-navy operational structure with warm snow-inspired surfaces and restrained status accents (WCAG AA contrast verified for body text and interactive controls).

```css
:root {
  /* Surfaces */
  --color-bg: #F5F7F5;
  --color-surface: #FFFFFF;
  --color-surface-subtle: #EEF2EF;
  --color-surface-sunken: #E7ECE9;

  /* Borders */
  --color-border: #D9E2DC;
  --color-border-strong: #BCC9C1;

  /* Text */
  --color-ink: #17283B;        /* Deep winter navy - primary headings & body */
  --color-ink-secondary: #4C5D67; /* High-contrast muted slate */
  --color-ink-muted: #64747E;  /* Labels & metadata (>= 4.5:1 on white) */

  /* Brand & Actions */
  --color-primary: #1F4E5F;    /* Deep winter teal-navy for primary CTAs */
  --color-primary-hover: #163A47;
  --color-primary-soft: #E6EFF2;

  --color-secondary: #2F6F62;  /* Evergreen accent for active/fulfilled states */
  --color-warm: #B86B2B;       /* Muted winter amber for urgency / High priority */
  --color-warm-soft: #FDF3E7;

  /* Semantic Status (always paired with text + icon) */
  --color-success: #1D6E49;
  --color-success-bg: #E9F5EF;
  --color-warning: #92520F;
  --color-warning-bg: #FCF3E3;
  --color-danger: #A62626;
  --color-danger-bg: #FBECEC;
  --color-info: #1F4E5F;
  --color-info-bg: #E8F1F4;

  /* Focus */
  --color-focus: #1F4E5F;
}
```

## 2. Typography

- **Primary family:** `Inter`, system-ui fallback (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`).
- **Monospace family:** `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace` — used strictly for reservation reference codes (`FR-XXXXXX`), correlation IDs, and idempotency keys.
- **Tabular numerals:** `font-variant-numeric: tabular-nums;` applied to all inventory counts, quantities, versions, percentages, and timestamps.
- **Hierarchy:**
  - Page title: `22px–24px`, semibold (`600`), tight tracking (`-0.02em`), line-height `1.25`.
  - Section heading: `15px–16px`, semibold (`600`).
  - Body / table cell: `14px`, regular (`400`) or medium (`500`), line-height `1.45`.
  - Metadata / label: `12px`, medium (`500`), line-height `1.35`.

## 3. Spacing, Radius & Elevation

- **Base unit:** `4px` (`8 / 12 / 16 / 20 / 24 / 32px` for layout rhythm).
- **Border radius:**
  - Controls (buttons, inputs, selects): `8px`
  - Cards, panels, tables, dialogs: `10px`–`12px`
  - Status badges: `6px` (avoid pill-everything)
- **Elevation:** Flat border-first hierarchy (`1px solid var(--color-border)`). Subtle shadow only for floating dialogs, drawers, and toasts.

## 4. Layout & Breakpoints

- **Mobile (`320px–767px`):** Single column, compact top bar, bottom navigation for volunteer primary routes (`Explore`, `My Pickups`, `Audit`, `Account`), accessible drawer for full navigation. Tables transform into labelled stacked cards. Minimum touch target `44×44px`.
- **Tablet (`768px–1023px`):** Collapsible sidebar drawer or slim top nav; two-column overview cards where readable; zero horizontal page overflow.
- **Desktop (`1024px–1439px`):** Persistent `232px` left sidebar + compact `56px` top bar with role switcher (clearly labelled Demo Mode when Cognito is not configured), live correlation status, and search.
- **Wide (`1440px+`):** Main content capped at `1400px` centered in workspace pane.

## 5. Status Badges (Text + Icon + Colour)

| Status | Colour | Icon | Label |
|---|---|---|---|
| `OPEN` | Info | `CircleDot` | Open |
| `FULFILLED` | Success | `CheckCircle2` | Fulfilled |
| `CLOSED` | Neutral | `XCircle` | Closed |
| `RESERVED` | Info | `BookmarkCheck` | Reserved |
| `PICKED_UP` | Warning | `Truck` | Picked up |
| `DELIVERED` | Success | `PackageCheck` | Delivered |
| `CANCELLED` | Neutral | `Ban` | Cancelled |
| `ISSUE_REPORTED` | Danger | `AlertTriangle` | Issue reported |
| `HIGH` priority | Warning/Danger | `ArrowUpCircle` | High |
| `CRITICAL` priority | Danger | `AlertOctagon` | Critical |
| `NORMAL` priority | Neutral | `MinusCircle` | Normal |

## 6. Signature Flows

1. **Reservation Confirmation:** Clear source → destination summary, exact integer quantity, `Idempotency-Key` generated once per intentional action, explicit reference ID returned by server.
2. **Reservation Conflict (`409`):** Calm, factual explanation ("Stock or demand changed before this reservation could be committed"), correlation ID displayed, zero stock deducted, prominent **Refresh availability** button.
3. **Concurrency Lab (Demo Proof):** Runs 50 real simultaneous HTTP `POST /api/reservations` requests against the backend's atomic transaction engine, displaying accepted count, rejected `409` count, final inventory invariants (`available + reserved === totalUsable`), and individual correlation IDs.
