# T068 — Add test health API endpoint

## Attempt 1
**Approach:** Create src/app/api/test-health/route.ts following the reference implementation from the old app-builder. The route runs `vitest run --reporter=json` in the parent project directory, parses JSON output, and returns {total, passed, failed, duration, timestamp}. Includes 5-minute caching and graceful error handling (text fallback parsing, zero-count fallback). Added co-located test file with 4 test cases.
**Result:** Success

### Files Created
- `src/app/api/test-health/route.ts` — GET endpoint that runs vitest, parses results, caches for 5 minutes
- `src/app/api/test-health/route.test.ts` — 4 tests: JSON parsing, cache hit, text fallback, zero-count fallback

### Implementation Details
- Uses `resolveProjectRoot()` from `@/lib/paths` to find parent project directory
- Runs vitest binary directly from `node_modules/.bin/vitest` (avoids npx overhead)
- 120-second timeout for test execution
- Primary: parses JSON reporter output (`numTotalTests`, `numPassedTests`, `numFailedTests`)
- Fallback: regex parsing of text output (`N passed`, `N failed`)
- Ultimate fallback: returns zeros if all parsing fails
- 5-minute TTL cache prevents excessive test runs
- All 203 tests pass (15 files)
