# T062 — Create tasks list page

## Attempt 1
**Approach:** Create /tasks route with 3 files following the existing logs page pattern. actions.ts fetches task entities from project_entities view with template_id=tmpl_task, batch-fetches etmpl_depends_on edges, and resolves deps. Client component renders a table with ID, Title, Status, Priority, Phase, Deps, Updated columns. Add status and phase filter dropdowns. Real-time subscription. Click row navigates to /tasks/[id].
**Result:** Success

Created 3 files:
- `src/app/tasks/actions.ts` — Server actions: `fetchTasks()` queries project_entities with template_id=tmpl_task, batch-fetches etmpl_depends_on edges, resolves deps into {short_id, name, status}[]. Extracts priority, phase, phase_name from entity.attributes. `fetchPhases()` returns distinct phases for filter dropdown. `getSupabaseConfig()` for real-time client.
- `src/app/tasks/tasks-client.tsx` — Client component: table with ID, Title, Status, Priority, Phase, Deps (as badges), Updated columns. Status and phase filter dropdowns. Real-time Supabase subscription on entities table. Click row navigates to /tasks/[id]. Pagination. Sorts by T-number ascending. Uses shared StatusBadge from T061.
- `src/app/tasks/page.tsx` — Server component: fetches initial data with Promise.all, passes to TasksClient. Error fallback UI.

No type errors in new files. Pre-existing build errors in push.ts are unrelated.
