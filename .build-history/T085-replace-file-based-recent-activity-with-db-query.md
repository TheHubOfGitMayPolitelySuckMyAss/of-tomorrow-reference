# T085 — Replace file-based Recent Activity with DB query

## Attempt 1
**Approach:** Replace the client-side /api/logs fetch in dashboard-client.tsx with a DB query in actions.ts. The server action queries project_entities for tmpl_task ordered by updated_at DESC, limit 8, returning short_id, name, status, and updated_at. The client component uses the server-provided data which auto-refreshes via the existing Supabase Realtime subscription and refreshData(). Updated the LogEntry type and Recent Activity card rendering to show StatusBadge and relative time.

**Result:** Success

### Changes made:

**src/app/dashboard/actions.ts:**
- Updated `LogEntry` interface: replaced file-based fields (slug, approach, result, resultStatus) with DB-sourced fields (shortId, name, status, updatedAt)
- Replaced `recentLogs: []` placeholder with actual DB query on `project_entities` for `tmpl_task` ordered by `updated_at DESC`, limit 8

**src/app/dashboard/dashboard-client.tsx:**
- Removed `ResultBadge` component (was rendering file-based result statuses)
- Removed `logs` and `logsLoading` state variables
- Removed `useEffect` that fetched `/api/logs` client-side (lines 128-165)
- Updated Recent Activity card to use `data.recentLogs` from server data (auto-refreshes via Realtime)
- Card now shows `StatusBadge` for task status, task name, and relative time via `formatRelativeTime`
- Removed unused imports: `Badge`, `LogEntry` type

**Real-time behavior:** The existing Supabase Realtime subscription on dashboard-client.tsx fires `refreshData()` on entity changes, which calls `fetchDashboardData()` server action. Since recentLogs is now part of that server action response, Recent Activity updates automatically when task statuses change in the DB — no separate client-side fetch needed.

All 204 tests pass. TypeScript compiles with no errors.
