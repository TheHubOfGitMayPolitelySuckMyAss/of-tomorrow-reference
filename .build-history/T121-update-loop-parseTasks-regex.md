# T121 — Update loop.ts parseTasksMd regex to match prefixed short_ids

## Attempt 1
**Approach:** Change the `(\w+)` capture group in the `parseTasksMd()` regex on line 230 of `src/loop.ts` to `([\w-]+)` so it matches both unprefixed IDs (`T001`) and business-prefixed IDs (`PUB-T001`). Audited the rest of loop.ts — worktree naming, log file lookup, branch naming, and activeTaskIds all use the shortId string as-is, so no other changes needed.
**Result:** Success

Changed `(\w+)` to `([\w-]+)` in the parseTasksMd regex (src/loop.ts line 230). This allows the regex to match hyphens in business-prefixed short_ids like `PUB-T001`. All 31 existing tests pass.
