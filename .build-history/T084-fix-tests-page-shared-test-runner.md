# T084 — Fix tests page by extracting shared test runner

## Attempt 1
**Approach:** Extract runTests() and cache from src/app/api/test-health/route.ts into src/lib/test-runner.ts. Update both the API route and the tests page server action to import from the shared module. Remove the HTTP self-call antipattern.
**Result:** Success

### Changes made:
1. **Created `src/lib/test-runner.ts`** — Shared module containing:
   - `TestResult`, `TestFileResult`, `TestHealthResult` type exports
   - `runTests(forceRefresh?)` — public function with cache logic (5-minute TTL)
   - `executeTests()` — private function that spawns vitest and parses results

2. **Updated `src/app/api/test-health/route.ts`** — Reduced to a thin wrapper that imports `runTests` from the shared module and re-exports types. The `GET` handler just delegates to `runTests(forceRefresh)`.

3. **Updated `src/app/tests/actions.ts`** — Removed the HTTP fetch to `localhost:3000/api/test-health`. Now imports `runTests` directly from `@/lib/test-runner`. The `fetchTestResults` server action calls `runTests()` directly, eliminating the port dependency.

All 204 tests pass (15 test files). The existing test-health route tests continue to work because vitest's `vi.mock("child_process")` intercepts the import chain through the shared module.
