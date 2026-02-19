# T064 — Create decisions list page

## Attempt 1
**Approach:** Create /decisions route with 3 files following the tasks list page pattern (T062). Server action queries project_entities where template_id=tmpl_decision, extracts statement/rationale/feedback_log from attributes. Client component renders table with ID, Statement, Status, Feedback count columns. Status filter dropdown with decision-specific statuses (active, challenged, revised, killed, ab_testing). Real-time Supabase subscription. Click row navigates to /decisions/[id]. Uses shared StatusBadge and formatRelativeTime from T061.
**Result:** Success

### Files created
- `src/app/decisions/actions.ts` — Server actions: fetchDecisions() queries project_entities with template_id=tmpl_decision, extracts statement/rationale/feedbackCount from entity attributes. getSupabaseConfig() for real-time client setup.
- `src/app/decisions/decisions-client.tsx` — Client component with table (ID, Statement, Status, Feedback, Updated columns), status filter dropdown (active/challenged/revised/killed/ab_testing), real-time subscription on entities table, D-number ascending sort, pagination, click-to-navigate to /decisions/[id].
- `src/app/decisions/page.tsx` — Server component that fetches initial data and renders DecisionsClient.

### Verification
- TypeScript compiles cleanly (no new errors; pre-existing push.ts errors only)
- All 205 tests pass across 15 test files
