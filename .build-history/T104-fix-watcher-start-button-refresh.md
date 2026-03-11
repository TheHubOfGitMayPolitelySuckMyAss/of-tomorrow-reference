# T104 — Fix watcher start button not refreshing UI immediately

## Attempt 1
**Approach:** Extract a `pollStatus` helper from the status polling useEffect so it can be called imperatively. Call it immediately after `startWatcher()` POST succeeds and after `killProcessByName()` DELETE succeeds. This bypasses the 30s idle polling interval and gives instant UI feedback.
**Result:** Success

**Changes:**
- Extracted `fetchStatus` callback from the inline poll function in the status polling `useEffect`, making it callable from action handlers
- Added `await fetchStatus()` after successful POST in `startWatcher()`
- Added `await fetchStatus()` after DELETE in `killProcessByName()`
- Added `await fetchStatus()` after successful POST in `startBuild()` for consistency
- All 213 tests pass, TypeScript compiles cleanly
