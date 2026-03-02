# T103 — Fix test-runner to discover vitest per test directory

## Attempt 1
**Approach:** Refactor executeTests() to iterate over each configured test directory, resolving vitest binary per directory (checking testDir/node_modules/.bin/vitest, then parent, then projectRoot fallback). Run vitest with cwd set to each test directory. Aggregate results across all directories. Preserve existing behavior when test_dirs is unset. Improve error handling to distinguish ENOENT from test failures.
**Result:** Success

### Changes

**src/lib/test-runner.ts** — Full refactor:
1. Added `resolveVitestBinary(startDir, projectRoot)` — walks up from startDir looking for `node_modules/.bin/vitest`, falls back to projectRoot. Returns null if not found.
2. Extracted `runVitestInDir(vitestPath, cwd, projectRoot)` — runs vitest in a single directory with proper error handling:
   - ENOENT errors (binary not found) logged with `console.warn`, returns zero results
   - Exit code 1 with JSON stdout parsed normally (test failures)
   - Other errors logged with warning
3. Added `aggregateResults(results)` — combines total/passed/failed/duration/testFiles across multiple runs, sorts failed first.
4. Refactored `executeTests()`:
   - When `test_dirs` is empty: resolves vitest from projectRoot, runs from projectRoot (preserves existing behavior)
   - When `test_dirs` is configured: iterates each directory, resolves vitest per-directory, runs with cwd=testDir, aggregates results
   - Missing vitest for any directory logs a warning and skips (no crash)
5. Added `existsSync` import for binary existence checks before spawning.

**src/lib/test-runner.test.ts** — New test file (6 tests):
- `resolveVitestBinary`: finds in startDir, walks up to parent (monorepo hoisting), falls back to projectRoot, returns null when not found
- Integration: returns zero results when vitest not found (empty test_dirs), returns zero when test_dirs points to dir without vitest

### Verification
- All 213 tests pass (16 test files), including 6 new test-runner tests
- console.warn messages confirm graceful handling of missing vitest binary
