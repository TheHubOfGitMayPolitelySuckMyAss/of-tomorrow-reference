# T048 — LLM-based merge conflict resolution in watcher

## Attempt 1
**Approach:** Replace the naive theirs-wins `resolveMergeConflict` in watcher.ts with an LLM-based approach modeled after the old app-builder's `attemptAutoResolve`. Key changes:

1. Added `parseConflictedFiles(statusOutput)` — parse `git status --porcelain` for UU/AA/DD/DU/UD markers
2. Added `isAutoResolveEnabled()` — check `WATCHER_AUTO_RESOLVE` env var (default true)
3. Added `buildResolvePrompt()` — construct prompt with conflict context and task log
4. Added `spawnResolveAgent()` — spawn `claude -p` with `--dangerously-skip-permissions` and `--max-turns 10`
5. Added `hasConflictMarkers()` — validate no `<<<<<<<` markers remain
6. Added `runTsc()` — run `tsc --noEmit` with 60s timeout to validate compilation
7. Replaced `resolveMergeConflict()` with a two-tier approach in `mergeToMain()`:
   - Fast-path: .logs/ files take branch version, sync files (tasks.md, decisions.md, id-map.json) take main version
   - If only trivial conflicts, commit immediately without LLM
   - If source files conflict, delegate to `attemptAutoResolve()` which:
     - Creates safety branch `pre-resolve-{taskId}` before attempting
     - Reads conflicted file contents with conflict markers
     - Reads the task's log file for context
     - Invokes Claude Code to edit the conflicted files
     - Validates: no conflict markers remain + tsc --noEmit passes
     - On success: `git add -A && commit`, deletes safety branch
     - On failure: `git merge --abort`, deletes safety branch
8. Exported `parseConflictedFiles`, `isAutoResolveEnabled`, `hasConflictMarkers` for testing
9. Made `mergeToMain` async (was sync) since LLM resolution is async
10. Added 19 new tests covering `parseConflictedFiles`, `isAutoResolveEnabled`, `hasConflictMarkers`

**Result:** Success

All 30 watcher tests pass. The one pre-existing failure in embeddings.test.ts (missing config.json in worktree) is unrelated.
