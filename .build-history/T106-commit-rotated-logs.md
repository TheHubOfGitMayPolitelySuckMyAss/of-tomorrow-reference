# T106 — Commit rotated logs before creating worktrees

## Attempt 1
**Approach:** In loop.ts, after the pull-sync commit and before the main loop starts spawning agents, add a step that stages and commits any new files in .build-history/logs/ (rotated log files). Uses the pattern: git add .build-history/logs/, then git diff --cached --quiet to check for staged changes, then commit if not quiet. Per D066.
**Result:** Success

Changes:
- `src/loop.ts` (~line 543): Added rotated log commit step between sync state commit and main loop. Stages `.build-history/logs/`, checks if anything was staged via `git diff --cached --quiet`, and commits with message "chore: commit rotated build logs" if there are changes.

All 213 tests pass. TypeScript compiles clean.
