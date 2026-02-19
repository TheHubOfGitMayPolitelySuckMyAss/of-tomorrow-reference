# T063 — Create task detail page

## Attempt 1
**Approach:** Create /tasks/[id] route with 3 files following the pattern from T062 (tasks list page). Server actions fetch task entity + resolve depends_on edges to dep tasks, constrains/serves edges to decision entities (source=decision, target=task per pull.ts:201-212), annotates edges to notes, and build logs from filesystem. Client component renders header with short_id + name + status badge, instructions card, dependencies card (linked), decision references card (linked), build log history with attempts, and notes section. Real-time subscription using shared Supabase client pattern.
**Result:** Success

Created 3 files:
- `src/app/tasks/[id]/actions.ts` — Server actions: `fetchTaskDetail(id)` fetches entity, resolves etmpl_depends_on edges to dep task entities, etmpl_constrains edges (decision→task) and etmpl_serves edges (task→decision) to decision entities, etmpl_annotates edges to note entities, and parses build logs from .logs/ filesystem. `getSupabaseConfig()` for real-time client.
- `src/app/tasks/[id]/page.tsx` — Server component: fetches task detail + Supabase config in parallel, handles not-found and error states.
- `src/app/tasks/[id]/task-detail-client.tsx` — Client component: header (short_id, name, status badge, priority, phase), instructions card, dependencies card (linked to /tasks/[depId]), decision references card (linked to /decisions/[decId]), build log history with attempt cards showing approach/result/details, notes section. Real-time subscription on entities table.

TypeScript compiles clean (only pre-existing push.ts error in build). All new code uses shared StatusBadge, formatRelativeTime from T061.
