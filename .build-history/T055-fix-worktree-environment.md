# T055 — Fix worktree environment: config.json, node_modules, npm install

## Attempt 1
**Approach:** After worktree creation in loop.ts `spawnAgent()`, add a `setupWorktreeEnvironment()` function that symlinks `.oftomorrow/` and `node_modules/` from the project root into the worktree. Symlinks (not copies) keep worktrees lightweight.

**Result:** Success

### Changes

**src/loop.ts:**
- Added `symlinkSync`, `lstatSync` to fs imports
- Added `setupWorktreeEnvironment(worktreePath)` function that symlinks `.oftomorrow/` and `node_modules/` from `projectPath()` into the worktree
- Called `setupWorktreeEnvironment(worktreePath)` in `spawnAgent()` after worktree creation but before agent spawn
- Function handles edge cases: target missing in project root (skip with log), already exists in worktree (skip), symlink failure (log error, don't throw)

**src/loop.test.ts:**
- Added `symlinkSync` and `lstatSync` to the fs mock
- Added 4 tests for `setupWorktreeEnvironment`:
  - Symlinks both items when target exists and link doesn't
  - Skips items not in project root
  - Skips items already in worktree
  - Handles symlinkSync errors gracefully without throwing

### Test Results
- 31/31 loop tests pass
- TypeScript compilation clean for loop.ts
- Pre-existing embeddings.test.ts failure (exactly the problem this task fixes — worktree lacks config.json)
