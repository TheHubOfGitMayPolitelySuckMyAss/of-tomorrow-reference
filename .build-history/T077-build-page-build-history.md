# T077 — Build page: replace unused build runs with task-level build history

## Attempt 1
**Approach:** Remove the unused BuildRun concept (createBuildRun, updateBuildRun, listBuildRuns) from Build page actions and the right sidebar showing "No build runs yet". Replace with a build history panel sourced from .build-history/ directory, showing task-level build history sorted by most recent timestamp. Each entry shows task short_id + title, attempt count, last result badge, and is expandable to show full attempt logs. Add status filter dropdown.
**Result:** Success

Changes made:
- **src/app/build/actions.ts**: Removed `BuildRun` type, `listBuildRuns`, `createBuildRun`, `updateBuildRun` (all database-backed build run operations). Replaced with `fetchBuildHistory()` server action that reads .build-history/ directory, parses markdown log files, extracts attempt data, and returns `TaskBuildLog[]` sorted by most recent file modification time. Only includes tasks with at least one attempt.
- **src/app/build/page.tsx**: Simplified to call `fetchBuildHistory()` instead of `listBuildRuns()`. Passes `initialLogs` to client.
- **src/app/build/build-client.tsx**: Removed all BuildRun-related state and logic (runs, currentRunId, selectedRunId, selectedRunOutput, viewRunOutput, clearSelection). Removed createBuildRun/updateBuildRun calls from startBuild flow — build streaming now works without database records. Replaced the right sidebar (which showed build run records with "No build runs yet") with a task-level build history panel featuring: status filter dropdown (All/Success/Failed/In Progress), expandable task entries showing short_id + title + attempt count + last result badge + timestamp, and full attempt details (approach, result, details) when expanded. Build history auto-refreshes when a build completes.
- All 203 tests pass. No new TypeScript errors.
