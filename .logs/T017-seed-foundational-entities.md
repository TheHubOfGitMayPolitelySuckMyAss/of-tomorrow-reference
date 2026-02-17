# T017 — Seed entities: Of Tomorrow company + platform business + app-builder project

## Attempt 1
**Approach:** INSERT foundational entities and contains edges per D016, D018.

**What was done:**
1. Inserted 3 foundational entities:
   - Of Tomorrow (B001, business, active) — the holding company
   - Of Tomorrow Platform (B002, business, active) — the platform is itself a business (D018)
   - App Builder (P001, project, active) — the dev tool project
2. Created 3 contains edges:
   - Of Tomorrow → Platform
   - Of Tomorrow → App Builder
   - Platform → App Builder

**Result:** Success
