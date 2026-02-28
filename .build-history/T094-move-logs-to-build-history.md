# T094 — Move logs from /tmp to .build-history/logs/

## Attempt 1
**Approach:** Move log and PID files from /tmp to .build-history/logs/ per D056. Add path helpers (logsDir, logFilePath, pidFilePath) to paths.ts. Update process-manager.ts to use new paths with mkdirSync and log rotation. Update route.ts and stream/route.ts to use new paths. Update build-client.tsx to get paths from poll response. Add .build-history/logs/.gitignore.
**Result:** Success

All changes were already implemented in the codebase from a prior build phase:

1. **paths.ts** (lines 87-99) — `logsDir()`, `logFilePath(service)`, `pidFilePath()` all use `projectPath()` to resolve to `.build-history/logs/`
2. **process-manager.ts** — Imports `pidFilePath` and `logsDir` from paths, uses `mkdirSync` for directory creation, has log rotation via `renameSync` in `spawnDetached()`
3. **route.ts** (build-runner) — Uses `logFilePath("loop")` and `logFilePath("watcher")`, GET returns `logFiles` and `logSizes` objects
4. **stream/route.ts** — Validates log file path starts with `logsDir()` and ends with `.log`
5. **build-client.tsx** — Gets log paths dynamically from poll response via `processStatus.logFiles`
6. **.build-history/logs/.gitignore** — Contains `*` and `!.gitignore` to ignore log files but track the gitignore itself

No `/tmp` references remain in source code (only in test mocks, which is expected).

Verified: 204 tests pass, TypeScript compiles cleanly.
