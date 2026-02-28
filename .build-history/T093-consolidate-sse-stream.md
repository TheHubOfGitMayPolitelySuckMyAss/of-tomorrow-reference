# T093 — Consolidate SSE stream into single useEffect

## Attempt 1
**Approach:** Phase 10 (commit 94508d2) already added `streamKey` state, added it to SSE useEffect deps, removed the duplicate stream connection from `startBuild`, and moved `refreshLogs()` to the stream-end handler. However, `processStatus.logFiles` remained in the SSE useEffect deps array. Since the status poll creates a new object reference every 3 seconds, this caused the SSE effect to re-fire on every poll — clearing the terminal and reconnecting repeatedly. Fix: use a ref for processStatus, limit SSE deps to `[activeLog, streamKey]`, and bump `streamKey` when logFiles first become available to trigger the initial connection.
**Result:** Success

**Changes:**
- `src/app/build/build-client.tsx`:
  - Added `processStatusRef` (line 64-65) to track latest processStatus without triggering re-renders
  - Added `logFilesReadyRef` (line 145) with `setStreamKey(k => k + 1)` in the poll handler (line 154-156) to trigger the initial SSE connection when log file paths first arrive
  - SSE useEffect now reads from `processStatusRef.current` instead of `processStatus` directly, avoiding stale closure issues
  - Changed SSE useEffect deps from `[activeLog, streamKey, processStatus.logFiles]` to `[activeLog, streamKey]` (line 253), per D055
  - Removed the `eslint-disable-next-line react-hooks/exhaustive-deps` comment since deps are now correct

**Why this works:**
- `streamKey` is bumped in three scenarios: (1) initial log file paths arrive from first poll, (2) `startBuild` triggers a new stream, (3) `activeLog` toggle changes the viewed log
- The ref pattern lets the SSE effect read the latest processStatus (for logFile paths and logSizes) without including it as a dependency
- No more terminal flickering from 3-second reconnection cycles
