# T031 — Build TypeScript loop runner (src/loop.ts)

## Attempt 1
**Approach:** Pull-sync, parse tasks.md, find eligible tasks, create worktree, spawn Claude Code agent. Fire-and-forget per D022. CLI with --max-parallel, --max-tasks, --max-iterations, --dry-run.

**What was done:**
1. Created src/loop.ts with runLoop() function
2. parseTasksMd() — parses tasks.md into structured entries with shortId, name, completed, deps
3. findEligibleTasks() — filters for unchecked tasks whose deps are all checked
4. spawnAgent() — creates git worktree, spawns `claude --print` with TASK env var, fire-and-forget
5. CLI flags: --max-parallel, --max-tasks, --max-iterations, --dry-run
6. Dry run tested: correctly identifies eligible tasks after pull-sync
7. Push-sync integration tested: updated completed task statuses in DB
8. 4 tests: eligible detection, dep filtering, completed exclusion, circular dep handling

**Result:** Success
