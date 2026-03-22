# T120 — Fix server-side sort order to use updated_at DESC in fetchTasks and fetchDecisions

## Attempt 1
**Approach:** Change `.order("short_id", { ascending: false })` to `.order("updated_at", { ascending: false })` in the main paginated list queries in `src/app/tasks/actions.ts` (line 102) and `src/app/decisions/actions.ts` (line 78). Leave `getNextShortId` and `ForSelect` queries unchanged since they serve different purposes.
**Result:** Success

Changed server-side sort order from `short_id DESC` to `updated_at DESC` in:
- `src/app/tasks/actions.ts` line 102 — `fetchTasks()` paginated list query
- `src/app/decisions/actions.ts` line 78 — `fetchDecisions()` paginated list query

Left unchanged (intentionally):
- `getNextTaskShortId()` (line 464) — needs `short_id DESC` to find highest ID
- `getNextDecisionShortId()` (line 264) — same
- `fetchTasksForSelect()` (line 485) — dropdown uses `short_id ASC`
- `fetchDecisionsForSelect()` (line 506) — dropdown uses `short_id ASC`

TypeScript compiles cleanly. Implements D070.
