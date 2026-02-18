# T042 — Build logs viewer page

## Attempt 1
**Approach:** Build a logs viewer page that displays task entities with their log data from `.logs/` files. Following the established server/client component pattern from the entities list page (T035).

Architecture:
1. Server actions to fetch task entities (template_id = 'tmpl_task') from Supabase
2. API route at `/api/logs` to read `.logs/*.md` files from disk and parse attempt history
3. Client component with:
   - Table of task entities with short_id, name, status, priority, updated date
   - Expandable rows showing attempt history parsed from log files
   - Color-coded result badges (Success = green, Failed = red, In Progress = blue)
   - Status filter and sort controls
   - Real-time Supabase subscription for task entity changes
4. Log file parsing: extract attempts (Approach, Result sections) from markdown

Files to create/modify:
- `src/app/logs/page.tsx` — Server component (replace stub)
- `src/app/logs/actions.ts` — Server actions for task entity queries
- `src/app/logs/logs-client.tsx` — Client component with expandable log viewer
- `src/app/api/logs/route.ts` — API route to read/parse log files from disk

**Result:** Success

Build compiles clean. All 73 tests pass (1 pre-existing failure in embeddings.test.ts unrelated to this task). The `/logs` page and `/api/logs` route are registered and functional.

Features implemented:
- Task entity list filtered to `template_id = 'tmpl_task'` with status filter
- Log files parsed from `.logs/*.md` directory via API route, extracting attempt number, approach, result status, and details
- Expandable table rows showing full attempt history inline below each task
- Color-coded result badges: Success (green), Failed (red), In Progress (animated blue), Unknown (outline)
- Priority badges from task entity attributes
- Real-time Supabase subscription for live task status updates
- Pagination (50 per page) with total count
- Loading skeletons while data fetches
- Graceful error handling if Supabase is unreachable
