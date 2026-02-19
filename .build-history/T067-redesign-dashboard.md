# T067 — Redesign dashboard for task-focused workflow

## Attempt 1
**Approach:** Replace the generic entity/process/stocks dashboard with a task-focused layout. New sections: (1) Summary cards row with Total Tasks, In Progress, Failed, Completed, Completion %, Test Health. (2) Two-column section — left: Recent Activity from log files, right: Decisions Needing Attention (challenged/ab_testing). (3) Quick Actions row with nav buttons. Remove all generic content (entity counts by template, stocks, processes, experiments).
**Result:** Success

Changes made to 3 files:

**src/app/dashboard/actions.ts** — Replaced `DashboardData` with task-focused types: `TaskStatusCounts` (total, in_progress, failed, completed), `LogEntry`, `DecisionAttention`. `fetchDashboardData()` now queries task counts by status and decisions with status challenged/ab_testing. Removed all generic queries: entity counts by template, active processes, process templates, recent entities, stocks overview, prediction stats, experiment status counts. Kept `getSupabaseConfig()` for real-time subscriptions.

**src/app/dashboard/dashboard-client.tsx** — Completely rewritten. Summary cards row: 6 cards (Total Tasks, In Progress, Failed, Completed, Completion %, Test Health). Test Health fetches from `/api/test-health` (T068 endpoint, gracefully handles missing). Two-column section: left shows last 8 build log entries fetched from `/api/logs` with result badges, short_id, and approach text; right shows decisions needing attention (challenged/ab_testing) with links to decision detail pages. Quick Actions row: Start Build, View Tasks, View Decisions, View Logs buttons. Removed: StatusBar component, entity type breakdown, active processes table, stocks overview, search bar, template-based rendering.

**src/app/dashboard/page.tsx** — Simplified server component. Removed `listEntityTemplates()` call and `templates` prop. Passes only `initialData`, `supabaseUrl`, `supabaseKey`, `companyId`.

All 199 tests pass. Pre-existing type error in push.ts unrelated to this task.
