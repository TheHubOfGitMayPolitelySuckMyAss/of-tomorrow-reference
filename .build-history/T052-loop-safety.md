# T052 — Add loop safety: max-attempts, task claiming, push-sync mutex

## Attempt 1
**Approach:** Implement three related safety improvements for the loop/sync system, referencing the old app-builder patterns at /Users/toddsampson/Github/app-builder/.

**Changes made:**

### 1. Max-attempts enforcement in loop.ts
- Added `MAX_ATTEMPTS = 3` constant
- Added `countLogAttempts(logContent)` — counts `## Attempt N` headers in log file content
- Added `findLogFile(logsDirPath, shortId)` — finds log file for a task in .logs/ directory
- Added `loadIdMap()` — loads id-map.json for short_id → entity ULID mapping
- Before spawning an agent, checks attempt count against MAX_ATTEMPTS. If reached, auto-fails the task in DB via `updateEntity()` and skips spawning
- `spawnAgent()` now returns `Promise<boolean>` (true = spawned, false = skipped)

### 2. Task claiming with optimistic locking in supabase.ts
- Added `claimTask(entityId)` function that sets entity status to 'in_progress' with `.in('status', ['pending', 'failed'])` guard
- Returns `{ claimed: boolean }` — true if the update affected a row, false if already claimed
- Uses Postgres-level conditional UPDATE for race-free optimistic locking
- Integrated into `spawnAgent()` — called after max-attempts check, before worktree creation. If claim fails, skips spawning

### 3. Push-sync mutex in push.ts
- Added in-memory `pushSyncLocked` boolean flag
- `pushSync()` now checks the lock, sets it, delegates to `pushSyncInternal()`, and releases in `finally` block
- Concurrent callers get a skip with log message instead of corrupting state
- Exported `isPushSyncLocked()` and `resetPushSyncLock()` for testing

### Tests added:
- `countLogAttempts` — 5 tests (empty, no headers, single, multiple, non-standard)
- `findLogFile` — 4 tests (missing dir, no match, match found, false prefix match)
- `claimTask` — 5 tests (company_id scoping, .in() filter, claimed=true, claimed=false, error)
- Push-sync mutex — 2 tests (initial state, reset)
- Total: 16 new tests, all passing (54 tests in modified files, 132 total passing)

**Result:** Success
