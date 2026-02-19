# T071 — Rename .logs/ to .build-history/ and update all references

## Attempt 1
**Approach:** Rename the .logs/ directory to .build-history/ on disk. Rename functions logsDir() to buildHistoryDir() and logPath() to buildHistoryPath() in paths.ts. Find and update ALL references across the codebase including paths.ts, paths.test.ts, watcher.ts, watcher.test.ts, push.ts, pull.ts, loop.ts, loop.test.ts, settings UI, task detail actions, API route, AGENTS.md, and README.md.
**Result:** Success

Changes made across 14 files:

**Core path functions (src/lib/paths.ts):**
- `logsDir()` → `buildHistoryDir()`, returns `.build-history` instead of `.logs`
- `logPath()` → `buildHistoryPath()`, returns `.build-history/T{id}-{slug}.md`

**Tests (src/lib/paths.test.ts):**
- Updated imports and assertions for new function names and `.build-history` path

**Sync system (src/sync/push.ts, src/sync/pull.ts):**
- Updated imports from `logsDir` to `buildHistoryDir`
- Updated console messages and comments from `.logs/` to `.build-history/`

**Loop runner (src/loop.ts):**
- Updated import and usage of `buildHistoryDir()`
- Updated agent spawn prompt: `.logs/${shortId}-*.md` → `.build-history/${shortId}-*.md`

**Watcher (src/watcher.ts):**
- Updated import to `buildHistoryDir`
- Updated 7 references: worktree `.logs/` paths, conflict resolution fast-path, log copy, git add commands

**Test files (src/watcher.test.ts, src/loop.test.ts):**
- Updated test data using `.logs/` paths to `.build-history/`
- Updated mock for `buildHistoryDir`

**UI (src/app/settings/actions.ts, settings-client.tsx):**
- Renamed `logsDirExists` → `buildHistoryDirExists` in SyncHealth interface
- Updated settings UI label from `.logs/` to `.build-history/`

**Task detail (src/app/tasks/[id]/actions.ts):**
- Updated import and usage to `buildHistoryDir`

**API route (src/app/api/logs/route.ts):**
- Updated import and usage to `buildHistoryDir`

**Documentation (AGENTS.md, README.md):**
- Updated all directory references from `.logs/` to `.build-history/`
- Updated project structure diagrams, setup instructions, and conventions

**Disk rename:**
- Renamed `.logs/` directory to `.build-history/` containing all 71 task log files

**Verification:**
- All 203 tests pass (15 test files)
- Build TypeScript error in push.ts:114 is pre-existing on main (unrelated to this task)
