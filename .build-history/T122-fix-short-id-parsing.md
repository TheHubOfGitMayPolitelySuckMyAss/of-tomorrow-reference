# T122 — Fix getNextShortId and bulkCreate to handle prefixed short_ids in the database

## Attempt 1
**Approach:** Fix four functions that use `.slice(1)` to extract numeric suffix from short_ids. The `.like("short_id", "T%")` filter already excludes prefixed IDs, but the lexicographic `.order()` is unreliable for finding the max number (e.g., "T99" sorts after "T271"). Fix by fetching all matching short_ids and computing max numeric suffix in code via regex. Also use regex extraction instead of `.slice(1)` in bulkCreate functions for robustness.

Changes:
1. `getNextShortId()` in src/app/tasks/actions.ts: Removed `.order().limit(1)`, now fetches all T%-matching short_ids, uses `match(/T(\d+)$/)` to extract numbers, and returns max+1.
2. `bulkCreateTasks()` in src/app/tasks/actions.ts: Replaced `.slice(1)` with `match(/T(\d+)$/)` regex extraction on getNextShortId() result.
3. `getNextDecisionShortId()` in src/app/decisions/actions.ts: Same fix as #1 but for D-prefix decisions.
4. `bulkCreateDecisions()` in src/app/decisions/actions.ts: Same fix as #2 but for D-prefix.

**Result:** Success — All 250 tests pass across 18 test files.
