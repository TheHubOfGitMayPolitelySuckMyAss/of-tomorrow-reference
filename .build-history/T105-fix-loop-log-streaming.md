# T105 — Fix loop log not streaming until page refresh

## Attempt 1
**Approach:** The SSE useEffect depends on `[activeLog, streamKey]` but reads `processStatusRef.current.logFiles` which is stale when streamKey increments during `startBuild`. The POST response returns `{ pid, logFile }` but `startBuild` ignored the logFile. Fix by capturing the logFile from the POST response, updating both processStatus state and processStatusRef eagerly, then incrementing streamKey so the SSE effect has the log file path available when it fires.
**Result:** Success

Changed `startBuild` in `src/app/build/build-client.tsx` to:
1. Destructure `{ pid, logFile }` from the POST response (was only `{ pid }`)
2. Update `processStatus` state with the logFile path immediately via `setProcessStatus`
3. Eagerly update `processStatusRef.current` so the SSE effect reads the correct path synchronously
4. Increment `streamKey` AFTER the ref is populated (was before)
5. Call `fetchStatus()` without await as a background refresh for full status details

All 213 tests pass. TypeScript compiles clean.
