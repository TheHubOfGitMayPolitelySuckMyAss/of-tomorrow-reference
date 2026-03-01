# T102 — Implement configurable test directories

## Attempt 1
**Approach:** Add optional test_dirs field to ProjectConfig in config.ts. Add getTestDirs() helper that resolves paths relative to project root, defaulting to [] when unset. Update test-runner.ts executeTests() to pass configured dirs to vitest. Update AGENTS.md test instructions.

**Changes:**
1. `src/lib/config.ts` — Added optional `test_dirs?: string[]` to `ProjectConfig` interface. Added `getTestDirs()` function that reads the config, returns `[]` if unset/empty, otherwise resolves each dir relative to the project root.
2. `src/lib/test-runner.ts` — Imported `getTestDirs` from config. Updated `executeTests()` to spread configured test dirs as positional arguments to vitest after `["run", "--reporter=json"]`.
3. `AGENTS.md` — Added note under "Run tests" step explaining that the test runner respects `test_dirs` in config.json.
4. `src/lib/config.test.ts` — Added 3 tests for `getTestDirs()`: returns empty when unset, returns empty when empty array, resolves relative paths to project root.

**Result:** Success
All 207 tests pass (15 test files), including the 3 new getTestDirs tests. Projects can now add `"test_dirs": ["src", "tests"]` to `.oftomorrow/config.json` to scope which directories vitest searches.
