# T109 — Fix page refresh potentially losing process running state

## Attempt 1
**Approach:** Add an `initializing` state that defaults to `true` and becomes `false` after the first successful GET /api/build-runner response. Disable all start/stop buttons and mode/parallelism selects while initializing. Replace the process status bar content with a spinner and "Checking process status…" message during initialization.
**Result:** Success

Changes in `src/app/build/build-client.tsx`:
1. Added `initializing` state initialized to `true`
2. Set `initializing` to `false` in `fetchStatus` after successful response
3. Added `disabled={initializing}` to Stop Loop button
4. Added `disabled={initializing || processStatus.loop.running}` to Run Build Loop button, mode select, and max parallel select
5. Wrapped process status bar content in conditional: shows `<Loader2>` spinner with "Checking process status…" while initializing, then shows the normal loop/watcher status once resolved

This prevents users from clicking Play during the brief window between page load and first status poll, which could have started a duplicate process.
