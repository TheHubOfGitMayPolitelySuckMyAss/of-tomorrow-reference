# T066 — Restructure sidebar and remove generic pages

## Attempt 1
**Approach:** Modify app-sidebar.tsx to have two nav groups (Project: Dashboard, Tasks, Decisions, Build, Logs; Tools: Graph, Chat, Settings). Delete all generic pages that no longer have nav entries: entities/, processes/, process-templates/, entity-templates/, stocks/, feedback-loops/. Update dashboard-client.tsx, graph-client.tsx, and logs-client.tsx to remove broken references to deleted routes.
**Result:** Success

### Changes made:
1. **src/components/app-sidebar.tsx** — Restructured from single flat nav list to two groups:
   - **Project**: Dashboard, Tasks, Decisions, Build, Logs
   - **Tools**: Graph, Chat, Settings
   - Removed unused icon imports (Box, Workflow, ClipboardList, FileJson, BarChart3, RefreshCw)
   - Added new icons (ListChecks, Lightbulb) for Tasks and Decisions

2. **Deleted 6 directories** (per D038 — no dead code):
   - src/app/entities/ (10 files)
   - src/app/processes/ (6 files)
   - src/app/process-templates/ (6 files)
   - src/app/entity-templates/ (6 files)
   - src/app/stocks/ (3 files)
   - src/app/feedback-loops/ (3 files)

3. **src/app/dashboard/dashboard-client.tsx** — Removed all router.push() navigation to deleted routes (/entities, /processes). Changed clickable buttons/cards to static divs. Removed unused useRouter import.

4. **src/app/graph/graph-client.tsx** — Removed entity detail navigation from node clicks (no generic entity detail page anymore). Removed unused useRouter import.

5. **src/app/logs/logs-client.tsx** — Changed task name click navigation from `/entities/${task.id}` to `/tasks/${task.id}` (correct route).

### Verification:
- `npx tsc --noEmit` passes (only pre-existing push.ts:114 type error remains, unrelated)
- No remaining references to deleted routes in src/
- All 6 directories confirmed deleted
