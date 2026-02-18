# T032 — Build filesystem watcher (src/watcher.ts)

## Attempt 1
**Approach:** Build watcher.ts that polls worktrees every 30s. On detecting a completed agent (log file with Result: Success or Failed), commit changes in the worktree, merge to main, run push-sync + pull-sync, commit sync state, and clean up. Failed tasks get committed and log copied to main for push-sync but worktree preserved for retry. Includes merge conflict resolution (log files take branch, sync files take main, source files take branch).
**Result:** Success

### What was built:
- `src/watcher.ts` — Filesystem watcher with polling loop
  - `startWatcher(options)` — Main entry point, polls on interval with graceful shutdown
  - `pollWorktrees()` — Scans worktrees dir, processes completed ones
  - `getWorktreeStatus()` — Inspects worktree log files to determine task result
  - `parseLogResult()` — Parses **Result:** lines from log content (D023)
  - `processWorktree()` — Full lifecycle: commit → merge → push-sync → pull-sync → commit sync → cleanup
  - `resolveMergeConflict()` — Strategy-based conflict resolution (logs=theirs, sync=ours, source=theirs)
  - `copyLogToMain()` — For failed tasks, copies log to main so push-sync can update DB
  - `commitSyncState()` — Post-sync commit of tasks.md/decisions.md/id-map.json
  - `cleanupWorktree()` — Removes worktree and branch
- `src/watcher.test.ts` — 11 tests covering parseLogResult and getWorktreeStatus

### CLI usage:
```bash
npx tsx src/watcher.ts                    # Poll every 30s (default)
npx tsx src/watcher.ts --interval 10000   # Poll every 10s
npx tsx src/watcher.ts --once             # Run once and exit
```

### How it pairs with loop.ts:
- `loop.ts` (spawner): pull-sync → find eligible → create worktree → spawn agent (fire-and-forget)
- `watcher.ts` (watcher): poll worktrees → detect completion → commit → merge → sync → cleanup
- Both independently restartable per D022
