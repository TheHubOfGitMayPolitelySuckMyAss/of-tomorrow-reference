# T124 — Implement bulk-add auto-numbering with prefix preservation

## Attempt 1
**Approach:** Per D071, update both parsers to accept bare headings without IDs, update bulk create functions to always auto-assign the numeric portion with prefix-aware numbering, and update modal UX.

**Changes:**

1. **parse-tasks.ts** — Added `prefix` field to `ParsedTask`. Parser now accepts bare `- [ ] **Title**` format (no ID required) in addition to existing `- [ ] **T001** — Title` and `- [ ] **PUB-T001** — Title` formats. Prefix is extracted from any ID present.

2. **parse-decisions.ts** — Added `prefix` field to `ParsedDecision`. Parser now accepts bare `### Statement` format (no ID required) in addition to existing `### D001 — Statement` and `### PUB-D001 — Statement` formats.

3. **tasks/actions.ts** — `getNextShortId()` now accepts optional `prefix` parameter to query prefix-scoped IDs (e.g. `PUB-T%`). `bulkCreateTasks()` collects unique prefixes, gets next available number per prefix, and always auto-assigns sequential numbers. Prefixed entries get `PUB-T003` (next available in that prefix), unprefixed get `T125` (next available).

4. **decisions/actions.ts** — Same pattern: `getNextDecisionShortId()` accepts optional prefix, `bulkCreateDecisions()` auto-numbers per prefix.

5. **bulk-add-modal.tsx** — Updated placeholder to show bare heading format. Description updated to explain auto-numbering. Preview shows `T(auto)` or `PUB-T(auto)` instead of typed IDs.

6. **bulk-add-decision-modal.tsx** — Same modal UX updates for decisions.

7. **Tests** — Added tests for bare headings, prefix extraction, mixed formats. All 269 tests pass (18 test files).

**Result:** Success
