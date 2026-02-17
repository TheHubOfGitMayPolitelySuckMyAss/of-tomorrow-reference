# T023 — Create path resolution module (src/lib/paths.ts)

## Attempt 1
**Approach:** Centralized resolveProjectRoot() with PROJECT_ROOT env support. Export path helpers for all project locations. Tests.

**What was done:**
1. Created src/lib/paths.ts with resolveProjectRoot(), projectPath(), configPath(), tasksPath(), decisionsPath(), logsDir(), logPath(), worktreesDir()
2. 7 tests passing covering all path helpers

**Result:** Success
