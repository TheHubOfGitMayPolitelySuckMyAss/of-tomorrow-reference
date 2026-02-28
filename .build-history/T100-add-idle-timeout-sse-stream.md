# T100 — Add idle timeout to SSE stream endpoint

## Attempt 1
**Approach:** In `stream/route.ts`: import `getProcessStatus`, accept `process` query param, add `idleCount` counter in the 500ms interval. When `idleCount >= 10` (5s idle) and process not running, send `done` event and close. In `build-client.tsx`: pass `process` query param to stream URL and handle the `done` event type.
**Result:** Success

### Changes

**`src/app/api/build-runner/stream/route.ts`:**
- Imported `getProcessStatus` from `@/lib/process-manager`
- Added `process` query param (`loop` | `watcher`) to specify which process to monitor
- Added `idleCount` counter that increments each 500ms poll when no new data arrives, resets to 0 on data
- When `idleCount >= 10` (5s idle) and `processName` is specified, checks if that process is still running via `getProcessStatus()`
- If process is not running, sends a `{type: "done"}` SSE event and closes the stream

**`src/app/build/build-client.tsx`:**
- Passes `&process=${activeLog}` query param to the stream URL so the server knows which process to monitor
- Handles the `done` event type by breaking out of the read loop, which triggers the existing build history refresh

All 204 tests pass.
