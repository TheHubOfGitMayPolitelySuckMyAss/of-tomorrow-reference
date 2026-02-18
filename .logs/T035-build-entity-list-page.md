# T035 — Build entity list page

## Attempt 1
**Approach:** Build a generic entity list page following the established server/client split pattern from T034 (Settings). The page:
1. Server component fetches templates, entities, and Supabase config — passes to client
2. Client component manages filter state (template type, status), renders a sortable table
3. Server actions wrap Supabase queries for client-side filter changes and count queries
4. Real-time subscription via Supabase channel (publishable key) for live entity updates
5. Clickable rows navigate to `/entities/{id}` (per UI patterns in decisions.md)
6. Added shadcn Table and Select components via `npx shadcn add`

**Files created/modified:**
- `src/app/entities/page.tsx` — async server component (replaced stub)
- `src/app/entities/entities-client.tsx` — client component with filters, table, sorting, pagination, real-time
- `src/app/entities/actions.ts` — server actions: fetchEntities (with total count), fetchTemplates, getSupabaseConfig
- `src/components/ui/table.tsx` — shadcn table component (added)
- `src/components/ui/select.tsx` — shadcn select component (added)

**Features:**
- Filter by entity template type (dropdown of all templates)
- Filter by status (dropdown of statuses found in data)
- Client-side sorting by: ID, name, status, created date, updated date
- Pagination (50 per page) with total count
- Real-time subscription via Supabase Realtime (company_id scoped)
- Loading skeletons while data fetches
- Graceful error handling if Supabase is unreachable
- Status badges with color-coded variants (active/completed = default, pending/draft = secondary, failed/killed = destructive)
- Template color applied to type column

**Result:** Success

Build passes clean. All 67 passing tests still pass (1 pre-existing failure in embeddings.test.ts due to missing config.json in worktree — not related to this task).
