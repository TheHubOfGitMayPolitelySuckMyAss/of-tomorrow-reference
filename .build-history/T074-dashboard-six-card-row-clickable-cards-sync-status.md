# T074 — Dashboard: six-card row, clickable cards, sync status, remove quick actions

## Attempt 1
**Approach:**
1. Make six stat cards clickable - Total/In Progress/Failed/Completed link to /tasks?status=X, Completion stays on dashboard, Test Health links to /tests
2. Add URL search param support to tasks page for status pre-filtering
3. Add sync status indicator in header with cloud icon, last sync time, green/red coloring
4. Create server action to trigger pullSync() on click
5. Remove Quick Actions section entirely
6. Update Decisions Needing Attention to include decisions with zero constrained tasks older than 24h

**Result:** Success

### Changes Made

**src/app/dashboard/dashboard-client.tsx:**
- Wrapped Total Tasks, In Progress, Failed, Completed cards in `<Link>` to `/tasks?status=X` (Total links to `/tasks` with no filter)
- Completion card has no link (stays on dashboard)
- Test Health card links to `/tests`
- All linked cards have hover effect (`hover:bg-muted/50`) and pointer cursor
- Added `SyncIndicator` component in upper-right header area with cloud icon:
  - Green `Cloud` icon when synced within 5 minutes
  - Red `CloudOff` icon when stale (>5 min or never synced)
  - Spinning `RefreshCw` icon while syncing
  - Shows relative time of last sync
  - Click triggers `triggerSync()` server action
- Removed Quick Actions section entirely
- Removed unused imports (Button, Play, Lightbulb)

**src/app/dashboard/actions.ts:**
- Added `triggerSync()` server action that calls `pullSync()` from `@/sync/pull`
- Updated `fetchDashboardData()` Decisions Needing Attention query:
  - Still includes `challenged` and `ab_testing` decisions
  - Now also includes `active` decisions with zero `constrains` edges that are older than 24 hours
  - Uses `project_edges` to check for constrains edges where decision is source
  - Deduplicates results

**src/app/tasks/page.tsx:**
- Added `searchParams` prop to accept `?status=X` URL parameter
- Passes `initialStatusFilter` to TasksClient when status param is present
- Pre-fetches tasks with the status filter server-side

**src/app/tasks/tasks-client.tsx:**
- Added `initialStatusFilter` prop
- Initializes `statusFilter` state from prop (defaults to "all" if not provided)

### Pre-existing Issues
- `push.ts` has TypeScript errors with `withRetry` return type inference — not related to this task

### Verification
- All 203 tests pass (15 test files)
- Build compiles successfully (only pre-existing push.ts type errors remain)
