# T038 — Build process list and detail pages

## Attempt 1
**Approach:** Build process list and detail pages following the patterns established by entity list (T035) and entity detail (T036) pages. Process list will show template name, status, current step, completion %. Detail page will show step-by-step view with entity links, routing decisions with LLM reasoning, and actions for pause/resume/hand off.
**Result:** Success

### Files created/modified:
- `src/app/processes/page.tsx` — Server component fetching processes, templates, and Supabase config
- `src/app/processes/actions.ts` — Server actions for fetching processes and process templates with pagination/filtering
- `src/app/processes/processes-client.tsx` — Client component with sortable/filterable table, real-time subscriptions, pagination, completion bar, current step display
- `src/app/processes/[id]/page.tsx` — Server component for process detail
- `src/app/processes/[id]/actions.ts` — Server actions for fetching process detail, updating status, and hand off
- `src/app/processes/[id]/process-detail-client.tsx` — Client component with step timeline visualization, learning loop section, status actions (pause/resume/hand off), real-time subscriptions

### Features:
- **Process list**: Template name, status badges, current step name (resolved from template steps), completion % bar, created/updated dates, sortable columns, template and status filters, pagination, real-time updates
- **Process detail**: Step-by-step timeline with completed/current/pending visual states, LLM routing indicators with prompt display, step state data, learning loop section (hypothesis/prediction/result/delta/decision), handoff notes form, pause/resume/hand off actions, template details sidebar with SOP status, feedback loops, guardrails, parent entity link
- TypeScript: clean compilation (0 new errors)
- Next.js build: succeeds with both routes registered (`/processes` static, `/processes/[id]` dynamic)
- Tests: all existing tests pass (1 pre-existing failure in embeddings.test.ts unrelated to this task)
