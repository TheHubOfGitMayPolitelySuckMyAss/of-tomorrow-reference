# T059 — Update Supabase helpers and UI server actions to use project-scoped views

## Attempt 1
**Approach:**
1. Regenerate TypeScript types to include project_entities and project_edges views
2. Update src/lib/supabase.ts helpers (listEntities, getEdgesForEntity, listAllEdges) to query from project_entities/project_edges views with .eq(project_id, config.project_id)
3. Add projectId() helper alongside existing companyId()
4. Update all server actions in src/app/ that query entities or edges directly to use project-scoped views
5. Update real-time subscriptions to include project scoping where applicable

**Result:** Success

### Changes Made

**src/lib/database.types.ts:**
- Added Views section with `project_entities` and `project_edges` view types (generated from Supabase)
- Updated Relationships for edges, entities, processes, and stocks_and_flows tables to include project_entities view references

**src/lib/supabase.ts:**
- Added `projectId()` export helper that reads project_id from config
- Updated `listEntities()` to query `project_entities` view with `.eq("project_id", pid)` instead of `entities` table with company_id
- Updated `getEdgesForEntity()` to query `project_edges` view with project_id scoping
- Updated `listAllEdges()` to query `project_edges` view with project_id scoping
- View rows cast to Entity/Edge types (view columns are nullable but always non-null due to INNER JOIN)

**Server Actions Updated (10 files):**
- `src/app/dashboard/actions.ts` — Entity counts, recent entities, prediction stats, task/experiment status breakdowns all query `project_entities` with project_id. Search entities scoped to project.
- `src/app/entities/actions.ts` — Count query uses `project_entities` with project_id
- `src/app/entities/new/actions.ts` — `generateNextShortId()` queries `project_entities` for short_id generation, ensuring project-scoped numbering
- `src/app/graph/actions.ts` — No direct queries (uses already-updated helpers)
- `src/app/stocks/actions.ts` — Stock entity config queries use `project_entities`; note edge queries use `project_edges`
- `src/app/feedback-loops/actions.ts` — Loop evaluation entities fetched from `project_entities`
- `src/app/chat/actions.ts` — Search entities and project context use `project_entities`
- `src/app/logs/actions.ts` — Task entity count uses `project_entities`
- `src/app/settings/actions.ts` — Sync health entity/edge counts use project-scoped views
- `src/app/processes/[id]/actions.ts` — No changes needed (queries by specific entity ID)

**Tests Updated:**
- `src/lib/supabase.test.ts` — Added project_id to config mock, added project_entities/project_edges chain mocks, updated getEdgesForEntity and listAllEdges tests to verify project_id scoping
- `src/app/entities/new/actions.test.ts` — Added `projectId` to supabase mock

**Real-time Subscriptions:**
- No changes needed. Supabase real-time only works with base tables, not views. Subscriptions on `entities`/`edges` tables with company_id filter remain unchanged. The callback handlers call server actions which now return project-scoped data.

**Pre-existing Issues (not introduced by this task):**
- `src/sync/push.ts` has TypeScript errors (withRetry type issues)
- `src/watcher.test.ts` has 12 failing tests (export mismatch with watcher.ts)
