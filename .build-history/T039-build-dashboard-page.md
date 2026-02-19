# T039 — Build dashboard page

## Attempt 1
**Approach:** Build the dashboard page at `/dashboard` (which `/` redirects to) with the following sections:
- Summary cards: Total Entities, Active Processes, Predictions, Stocks Tracked
- Entity type breakdown (by template with color dots and counts)
- Task status bar (visual breakdown with colored segments)
- Experiment status bar (visual breakdown with colored segments)
- Active processes table (name, template, status, completion %)
- Recent activity feed (10 most recently updated entities)
- Stocks overview table (stock name, level, unit, observed date)
- Semantic search bar with live entity search (debounced, dropdown results)
- Real-time updates via Supabase postgres_changes subscriptions on entities and processes tables

**Architecture:**
- `src/app/dashboard/page.tsx` — Server component that fetches initial data in parallel (dashboard data, entity templates, Supabase config)
- `src/app/dashboard/actions.ts` — Server actions: `fetchDashboardData()` aggregates all dashboard stats, `searchEntities()` does text search, `getSupabaseConfig()` returns client config
- `src/app/dashboard/dashboard-client.tsx` — Client component with all interactive UI, real-time subscriptions, search

**Follows existing patterns:**
- Same server/client split as entities and processes pages
- Same StatusBadge, formatDateTime patterns
- Same Card/Table/Badge component usage from shadcn/ui
- Same real-time subscription pattern with Supabase
- Clickable cards navigate to relevant list pages

**Result:** Success

All existing tests pass (73/74 — 1 pre-existing failure in embeddings.test.ts unrelated to this work). Next.js build compiles successfully. TypeScript type check passes (1 pre-existing error in watcher.test.ts unrelated).
