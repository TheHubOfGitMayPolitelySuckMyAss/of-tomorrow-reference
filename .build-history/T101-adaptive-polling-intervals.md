# T101 — Implement adaptive polling intervals on build page

## Attempt 1
**Approach:** In build-client.tsx: (1) Replace the fixed 3s `setInterval` for status polling with recursive `setTimeout` — 3s when a process is running, 30s when idle. (2) For build history polling, only create the interval while `isRunning` is true, and return early (no interval) when idle. Keep the running→stopped transition refresh.
**Result:** Success

Changes in `src/app/build/build-client.tsx`:

1. **Status polling** (was lines 146-173): Replaced `setInterval(poll, 3000)` with recursive `setTimeout`. After each poll response, schedules the next poll at 3s if a process is running or 30s if idle. On fetch error, retries at the 30s idle rate. Used a `cancelled` flag for clean teardown instead of the old `clearInterval`.

2. **Build history polling** (was lines 344-358): Added an early return (`if (!isRunning) return`) so no `setInterval` is created when both loop and watcher are stopped. The running→stopped transition refresh is preserved since it fires before the early return check.

3. **Cleanup**: Removed the now-unused `statusPollRef` ref that previously held the interval ID.

Net effect per D063: When no process is running, status polls drop from ~20/min to ~2/min, and build history polls drop from ~2/min to zero.
