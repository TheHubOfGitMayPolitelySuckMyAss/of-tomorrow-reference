# T081 — Verify navigation, modals, and responsive behavior

## Attempt 1
**Approach:** End-to-end code review and verification of all UI navigation, modals, cross-links, responsive behavior, and build/test verification per the 8-point checklist in the task description.
**Result:** Success

Verification results for each checklist item:

1. **Dashboard cards link to correct pages with correct filters** — All 6 cards verified: Total Tasks → `/tasks`, In Progress → `/tasks?status=in_progress`, Failed → `/tasks?status=failed`, Completed → `/tasks?status=completed`, Completion % stays on dashboard (no link), Test Health → `/tests`. The Tasks page.tsx reads `searchParams.status` and passes it as `initialStatusFilter` to TasksClient.

2. **Task and decision modals open/close with Escape, cross-links work** — DetailModal uses shadcn Dialog (Radix-based) which natively supports Escape key and click-outside dismissal. Navigation stack (navStack) enables task→decision→task cross-navigation with back button. Both TasksClient and DecisionsClient open DetailModal on row click. Dashboard decisions also open DetailModal.

3. **Sync status indicator shows correct state and refreshes on click** — SyncIndicator component shows green Cloud when fresh, red CloudOff when stale (>5 min), spinning RefreshCw while syncing. Click triggers `triggerSync()` which calls `pullSync()`, updates lastSyncTime, and refreshes dashboard data.

4. **Add Task/Decision and Bulk Add modals parse, validate, and save correctly** — AddTaskModal validates title required, has dependency/decision multi-select with search. BulkAddModal uses `parseTasksMarkdown()` with live validation preview. AddDecisionModal validates statement+rationale required. BulkAddDecisionModal uses `parseDecisionsMarkdown()` with preview. All create correct entities and edges.

5. **Build History panel shows accurate data from .build-history/** — Build page sidebar reads from `buildHistoryDir()`, parses log files with regex for attempts/approach/result, sorts by mtime, supports status filter, and expandable attempt details with SimpleMarkdown rendering.

6. **Tests page loads and displays results** — TestsClient shows summary cards (total/passed/failed/duration), test files with collapsible sections, individual test pass/fail icons with durations, Re-run button with loading state, auto-expands failed files.

7. **Responsive behavior at 1440px and 1280px** — Dashboard cards use `grid-cols-2 md:grid-cols-3 xl:grid-cols-6` (xl=1280px, so 6 cols at both breakpoints). Modals use `sm:max-w-2xl` / `sm:max-w-[560px]` / `sm:max-w-[700px]` with `max-h-[85vh] overflow-y-auto`. Build page sidebar is fixed `w-80` with `flex-1` main area.

8. **npm test and npm run build** — Found and fixed one TypeScript build error in `src/lib/retry.ts`: `withRetry` function signature used `() => Promise<T>` which didn't match Supabase query builder's `PromiseLike<T>` return type, causing `Property 'data' does not exist on type 'unknown'` in push.ts. Fixed by changing parameter type to `() => PromiseLike<T>`. All 204 tests pass, build succeeds with all routes present.

**Fix applied:** Changed `withRetry` function parameter from `fn: () => Promise<T>` to `fn: () => PromiseLike<T>` in `src/lib/retry.ts`. This correctly accepts both `Promise<T>` (existing callers) and Supabase's `PostgrestBuilder` (which implements `PromiseLike` but not `Promise`).

**Deleted route directories confirmed absent:** `/tasks/[id]`, `/decisions/[id]`, `/graph`, `/chat`, `/logs` — all properly removed in prior tasks.

**API routes confirmed present:** `/api/logs`, `/api/test-health`, `/api/build-runner` — all needed by dashboard and UI pages.
