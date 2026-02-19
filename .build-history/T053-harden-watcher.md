# T053 — Harden watcher with battle-tested patterns from old app-builder

## Attempt 1
**Approach:** Port six proven improvements from the old app-builder watcher:
1. Use `git worktree list --porcelain` instead of readdirSync for worktree discovery — authoritative source with branch info
2. Add MERGE_HEAD guard — check for .git/MERGE_HEAD at start of each poll, skip pass if present
3. Add stale code detection — snapshot mtimes of watcher.ts, push.ts, pull.ts, supabase.ts at startup, warn with ANSI banner if they change
4. Replace `git add -A` with explicit file staging to avoid committing unwanted files
5. Add `git worktree prune` after cleanup
6. Add SIGTERM wait before worktree removal in loop.ts SIGINT handler — give child process time to exit

**Result:** Success

### Changes Made

**src/watcher.ts:**
- Added `parseWorktreeList()` — parses `git worktree list --porcelain` output into structured `WorktreeInfo[]` entries. Filters to only task/ branches and extracts shortId. Exported for reuse by loop.ts.
- Replaced `readdirSync`-based worktree discovery in `pollWorktrees()` with `git worktree list --porcelain`. This is the authoritative source — git tracks branch names and paths, so we don't have to guess from directory names.
- Added MERGE_HEAD guard at the top of `pollWorktrees()` — checks for `.git/MERGE_HEAD` and skips the entire pass if git is mid-merge, preventing corruption.
- Added stale code detection: `WATCHED_SOURCE_FILES`, `snapshotSourceMtimes()`, `detectStaleSourceFiles()`, `printStaleCodeWarning()`. Startup snapshots mtimes of key files; each poll checks for changes and prints an ANSI banner warning.
- Updated `startWatcher()` to snapshot mtimes at startup and check for stale code before each poll pass.
- Updated `getWorktreeStatus()` signature to accept `taskId` and `branch` directly (from parsed worktree list) instead of deriving from directory name.
- Replaced `git add -A` in `commitWorktreeChanges()` with explicit staging of `.logs/`, `src/`, and known config files (package.json, tsconfig.json, etc.). Prevents accidentally committing secrets, build artifacts, or other unwanted files.
- Replaced `git add -A` in `attemptAutoResolve()` with explicit staging of the conflicted files only.
- Updated `commitSyncState()` to stage files individually instead of using a shell glob.
- Added `git worktree prune` in `cleanupWorktree()` after removing worktree and deleting branch.
- Removed unused `worktreesDir` import (no longer needed with porcelain-based discovery).

**src/loop.ts:**
- Added `SIGTERM_WAIT_MS = 5000` constant.
- Rewrote `cleanupAndExit()` to be async with a 3-step process: (1) send SIGTERM to all agents, (2) wait 5 seconds for graceful exit, (3) force SIGKILL remaining and remove worktrees. This prevents removing a worktree while the child process is still writing its final log state.

**src/watcher.test.ts:**
- Added `parseWorktreeList` test suite (6 tests): parses task worktrees, excludes main, excludes non-task branches, handles empty output, handles bare/detached worktrees, uppercases shortId.
- Added stale code detection test suite (5 tests): snapshots mtimes, detects changes, returns empty when unchanged, validates WATCHED_SOURCE_FILES contents, printStaleCodeWarning doesn't throw.
- Updated `getWorktreeStatus` tests to use new 3-parameter signature.
- All 41 watcher tests pass, all 18 loop tests pass.
