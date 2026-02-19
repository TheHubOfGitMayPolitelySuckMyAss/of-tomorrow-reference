# T054 — DRY cleanup: deduplicate functions, exclude worktree tests, add pull-sync tests

## Attempt 1
**Approach:** Implement all 6 sub-tasks from the task description.
**Result:** Success

### Changes made:

1. **Extracted shared parseResult() into src/lib/log-parser.ts**
   - Created `src/lib/log-parser.ts` with the shared `parseResult()` function and `LogResult` type
   - Updated `src/sync/push.ts` to import from `../lib/log-parser` instead of having its own copy
   - Updated `src/watcher.ts` to import from `./lib/log-parser` — `parseLogResult()` now delegates to the shared function
   - Updated `src/sync/push.test.ts` to import `parseResult` from the shared module
   - Added `src/lib/log-parser.test.ts` with 8 tests for the shared module

2. **Verified resolveProjectRoot() deduplication (T049)**
   - Confirmed: `config.ts` already imports `resolveProjectRoot` from `paths.ts` — no duplicate exists

3. **Added exclude pattern for worktrees/ to vitest.config.ts**
   - Added `exclude: ["**/node_modules/**", "**/dist/**", "worktrees/**"]` to prevent tests from active worktrees doubling the count

4. **Added pull-sync tests (src/sync/pull.test.ts)**
   - 23 tests covering: `buildDepsMap`, `buildRefsMap`, `generateDecisionsMd`, `generateTasksMd`, `groupByPhase`
   - Exported internal functions from `pull.ts` for testability
   - Tests cover edge cases: empty inputs, missing entities, mixed edge types, phase sorting

5. **Removed hardcoded phase ranges in pull-sync groupByPhase**
   - Updated all task entities in DB with `phase` (number) and `phase_name` (string) attributes
   - Rewrote `groupByPhase()` to read phase info from entity attributes instead of hardcoded T-number ranges
   - Tasks without a phase attribute fall back to "Uncategorized"
   - New tasks automatically get grouped correctly when their phase attribute is set

6. **Removed worktree path from agent spawn prompt in loop.ts**
   - Removed `Your worktree is at ${worktreePath}.` from the spawn prompt
   - Agent already has `cwd` set to the worktree, so the absolute path was redundant and potentially confusing

### Test results:
- 31 new tests (8 log-parser + 23 pull-sync) — all passing
- 64 tests in affected files (push, watcher, loop) — all passing
- 179/180 total tests passing (1 pre-existing failure in embeddings.test.ts due to missing config.json in worktree — T055 scope)
