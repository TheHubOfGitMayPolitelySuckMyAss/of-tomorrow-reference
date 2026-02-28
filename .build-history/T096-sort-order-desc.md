# T096 — Change sort order in decisions and tasks queries

## Attempt 1
**Approach:** Change sort order in fetchDecisions and fetchTasks queries from created_at DESC / short_id ASC to short_id DESC per D058.
**Result:** Success

Changes were already applied in commit 94508d2 as part of a batch commit. Verified both files:

1. `src/app/decisions/actions.ts:78` — `.order("short_id", { ascending: false })` (short_id DESC) ✓
2. `src/app/tasks/actions.ts:102` — `.order("short_id", { ascending: false })` (short_id DESC) ✓

Newest items now appear on page 1 in both the Decisions and Tasks list pages, consistent with D058.
