# T076 — Decisions page: add columns, add decision creation modals

## Attempt 1
**Approach:** Add Tasks column (constrained task count) to decisions table. Add "Add Decision" and "Bulk Add" buttons with modal forms. Follow the T075 task creation modal pattern. Create parse-decisions.ts for markdown parsing with validation preview.

**Changes:**
1. `src/app/decisions/actions.ts` — Added `constrainedTaskCount` to `DecisionRow`, batch-fetches constrains edges to compute task counts per decision. Added `createDecision()`, `bulkCreateDecisions()`, `getNextDecisionShortId()` server actions with contains edge creation.
2. `src/app/decisions/parse-decisions.ts` — New parser for decisions.md markdown format (`### D### — statement`, `**Rationale:** text`, optional `**Success Criteria:** text`). Validates short_id format and required rationale field.
3. `src/app/decisions/add-decision-modal.tsx` — Modal form with statement, rationale, success_criteria, and status fields. Statement and rationale required.
4. `src/app/decisions/bulk-add-decision-modal.tsx` — Textarea accepting decisions.md markdown format with live validation preview showing parsed decisions and errors. Confirm button to save.
5. `src/app/decisions/decisions-client.tsx` — Added Tasks column (constrained task count), Add Decision & Bulk Add buttons in header area. Updated COL_COUNT to 6, added skeleton cells for new column.

**Tests:** All 203 tests pass. Parser manually verified with valid decisions, invalid IDs, missing rationale, and success criteria edge cases. TypeScript compiles cleanly (only pre-existing push.ts errors unrelated to this task).

**Result:** Success
