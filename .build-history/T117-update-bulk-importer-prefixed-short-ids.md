# T117 — Update bulk importer to pass through prefixed short_ids

## Attempt 1
**Approach:** Modify `bulkCreateTasks` and `bulkCreateDecisions` in the server actions to detect prefixed short_ids (containing a business prefix like `PUB-T001`) and pass them through as-is, while continuing to auto-assign sequential numbers for unprefixed IDs. Also fix `getNextShortId` and `getNextDecisionShortId` to filter to unprefixed IDs only when determining the next sequential number (prefixed IDs like `PUB-T001` don't start with `T`/`D` so they'd break the `slice(1)` number extraction). Updated modal descriptions to explain prefix pass-through behavior.
**Result:** Success

### Changes made:
1. **`src/app/tasks/actions.ts`**:
   - `getNextShortId()`: Added `.like("short_id", "T%")` filter so prefixed IDs (which start with the business prefix, not `T`) don't interfere with sequential numbering.
   - `bulkCreateTasks()`: Added `isPrefixed()` helper. Prefixed short_ids from parsed markdown are stored as-is; unprefixed IDs continue to get auto-assigned sequential numbers.

2. **`src/app/decisions/actions.ts`**:
   - `getNextDecisionShortId()`: Added `.like("short_id", "D%")` filter (same rationale as tasks).
   - `bulkCreateDecisions()`: Added `isPrefixed()` helper with same pass-through logic.

3. **`src/app/tasks/bulk-add-modal.tsx`**: Updated description to explain prefix behavior.

4. **`src/app/decisions/bulk-add-decision-modal.tsx`**: Updated description to explain prefix behavior.

All 250 tests pass.
