# T123 — Add prefixed short_id test coverage to loop.test.ts and watcher.test.ts

## Attempt 1
**Approach:** Add test cases for prefixed short_ids (e.g., PUB-T001, LQ-D003) to existing test suites in loop.test.ts and watcher.test.ts. Cover parseTasksMd, findEligibleTasks, computeSpawnPlan, findLogFile, parseWorktreeList, and getWorktreeStatus with prefixed ID scenarios.
**Result:** Success

### Changes
- **loop.test.ts**: Added 7 new tests:
  - `parseTasksMd`: prefixed short_id parsing (PUB-T001), mixed prefixed/unprefixed tasks
  - `findEligibleTasks`: prefixed dep resolution, eligible prefixed tasks with no deps
  - `computeSpawnPlan`: spawning prefixed tasks
  - `findLogFile`: finding log files for prefixed IDs, no false matches between prefixed/unprefixed
- **watcher.test.ts**: Added 4 new tests:
  - `parseWorktreeList`: prefixed branch names (task/pub-t001), mixed prefixed/unprefixed worktrees
  - `getWorktreeStatus`: success detection for prefixed task ID, in_progress for prefixed task with no log

All 261 tests pass (18 files).
