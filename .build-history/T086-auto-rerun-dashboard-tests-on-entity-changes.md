# T086 — Auto-rerun dashboard tests on entity changes

## Attempt 1
**Approach:** Extract test health fetch into a reusable function in dashboard-client.tsx. Hook it into the existing Realtime subscription with a 30-second debounce using useRef + setTimeout. Add isRefreshingTests state with spinner overlay on the test health card. Call /api/test-health?refresh=true to bypass cache. Prevent concurrent runs with a ref guard.
**Result:** Success

### Changes made to `src/app/dashboard/dashboard-client.tsx`:

1. **Added `useRef`** to imports for debounce timer and concurrency guard.

2. **New state/refs:**
   - `isRefreshingTests` state — drives spinner overlay on test health card
   - `testDebounceRef` — holds the 30-second debounce timer ID
   - `testRunningRef` — prevents concurrent test runs

3. **`refreshTestHealth(bypassCache)`** — reusable function that:
   - Skips if a test run is already in progress (`testRunningRef.current`)
   - Shows spinner overlay when `bypassCache=true`
   - Calls `/api/test-health?refresh=true` to bypass the 5-minute cache on entity changes
   - Falls back to cached `/api/test-health` for initial load

4. **`scheduleTestRefresh()`** — debounces test refresh with 30-second delay:
   - Clears any existing timer on each new entity change event
   - Only fires after 30 seconds of no new events

5. **Realtime subscription callback** now calls both `refreshData()` and `scheduleTestRefresh()` on entity changes.

6. **Spinner overlay** on the Test Health card — shows a `Loader2` spinner with semi-transparent background while tests are re-running.

7. **Cleanup** — debounce timer is cleared on component unmount.

All 204 tests pass. TypeScript compiles cleanly.
