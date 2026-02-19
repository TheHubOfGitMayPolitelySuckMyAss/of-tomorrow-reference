# T078 — Create Tests page

## Attempt 1
**Approach:** Create /tests route with page.tsx, actions.ts, tests-client.tsx following existing page patterns (build, tasks). Update the test-health API to return detailed per-file/per-test results and support a force-refresh cache-bust parameter. Add Tests nav item to sidebar between Build and Settings. Client will display summary bar, collapsible file sections with individual test results, and a Re-run Tests button.
**Result:** Success

Changes made:

1. **Updated `/api/test-health` route** (`src/app/api/test-health/route.ts`):
   - Added `TestResult`, `TestFileResult` interfaces for detailed per-test data
   - Added `testFiles` array to `TestHealthResult` with file path, status, individual tests (name, status, duration, failure messages)
   - Added `maxBuffer: 10MB` for detailed JSON output
   - Added `?refresh=true` query parameter to bypass 5-minute cache
   - Sort: failed files first, then alphabetically
   - Backward compatible — existing dashboard `total/passed/failed` fields unchanged

2. **Created `/tests` route** (3 files):
   - `src/app/tests/page.tsx` — Server component, fetches initial results, error fallback
   - `src/app/tests/actions.ts` — Server action `fetchTestResults(forceRefresh)` calling the API
   - `src/app/tests/tests-client.tsx` — Client component with:
     - Summary bar: Total, Passed, Failed, Duration cards
     - Overall status banner (green all-pass / red has-failures)
     - Test files as collapsible sections, color-coded green/red
     - Individual tests with pass/fail icons, duration, failure messages
     - Re-run Tests button with loading state (up to 120s)
     - Auto-expands failed files on load
     - Timestamp of last run

3. **Updated sidebar** (`src/components/app-sidebar.tsx`):
   - Added Tests nav item with FlaskConical icon between Build and Settings

4. **Updated tests** (`src/app/api/test-health/route.test.ts`):
   - Updated existing tests to pass Request object (new API signature)
   - Added test for `testFiles` in response
   - Added test for `?refresh=true` cache bypass
   - All 5 tests pass

Verification:
- All 204 tests pass (15 test files)
- No TypeScript errors in changed files
- Pre-existing build error in push.ts:114 is unrelated (confirmed on main branch)
