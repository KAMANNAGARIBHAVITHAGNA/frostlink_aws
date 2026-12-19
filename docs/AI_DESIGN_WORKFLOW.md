# AI Design Workflow (`docs/AI_DESIGN_WORKFLOW.md`)

## Environment Check
- Sandbox mode has no outbound internet access, so external CLI skill installers (`ui-ux-pro-max-cli`, `impeccable`, `taste-skill`, `anti-slop`) were not downloaded or executed blindly.
- No global configurations were modified.

## Applied Design Governance
The principles from the PRD's recommended workflow were applied directly inside the repository:
1. **Design system first (`DESIGN.md`):** Established coherent winter-navy/evergreen/warm-amber tokens, tabular numerals for quantities, semantic status badges paired with icons, and flat border-first elevation before building screens.
2. **Project guardrails (`.agents/rules/frostlink.md`):** Enforced anti-slop rules—no generic SaaS gradients, no fake impact stats, no dead buttons, no decorative charts, no optimistic inventory decrements, and realistic labelled demo data.
3. **Critique & Responsive Review:** After implementing the frontend, we will verify all interactive flows, keyboard focus, empty/error/conflict states, and responsive breakpoints (360px, 768px, 1280px, 1440px).
