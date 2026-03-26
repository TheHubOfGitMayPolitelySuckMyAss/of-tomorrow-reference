# T125 — Fix LIKE pattern in getNextShortId to exclude prefixed IDs starting with T or D

## Attempt 1
**Approach:** Add a NOT LIKE filter to exclude prefixed (hyphenated) IDs when querying for unprefixed short IDs in both getNextShortId() (tasks/actions.ts) and getNextDecisionShortId() (decisions/actions.ts). The unprefixed LIKE pattern `T%` matches prefixed IDs like `TR-T001` because they start with T. Adding `.not('short_id', 'like', '%-%')` when no prefix is provided excludes these.
**Result:** Success

### Changes
- `src/app/tasks/actions.ts` line 457-467: Changed `getNextShortId()` to use a mutable query builder and append `.not("short_id", "like", "%-%")` when no prefix is provided
- `src/app/decisions/actions.ts` line 257-267: Same fix applied to `getNextDecisionShortId()`

Both functions now correctly scope the LIKE query: prefixed queries (e.g. `PUB-T%`) work as before, while unprefixed queries (`T%` / `D%`) exclude any IDs containing hyphens. All 269 tests pass.
