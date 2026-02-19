# T065 — Create decision detail page

## Attempt 1
**Approach:** Create /decisions/[id] route with 3 files following the same pattern as the task detail page (T063). Server actions fetch the decision entity + constrains edges to find constrained tasks, plus annotates edges for notes. Client component displays header with short_id + statement + status, rationale card, success criteria card, constrained tasks card (linked to /tasks/[id]), feedback log section, and notes section. Real-time subscription included.
**Result:** Success

Created 3 files:
- `src/app/decisions/[id]/actions.ts` — Server actions: `fetchDecisionDetail(id)` fetches entity, resolves etmpl_constrains edges (decision=source, tasks=targets), resolves etmpl_annotates edges for notes. Extracts statement, rationale, success_criteria, feedback_log from entity attributes. `getSupabaseConfig()` for real-time client setup.
- `src/app/decisions/[id]/page.tsx` — Server component with error/not-found handling, follows exact pattern from task detail page.
- `src/app/decisions/[id]/decision-detail-client.tsx` — Client component with: back button to /decisions, header (short_id + statement + status badge), rationale card, success criteria card, constrained tasks card with links to /tasks/[id], feedback log section, notes section. Real-time Supabase subscription for live updates.

TypeScript compilation clean for all new files (4 pre-existing errors in push.ts unrelated to this task).
