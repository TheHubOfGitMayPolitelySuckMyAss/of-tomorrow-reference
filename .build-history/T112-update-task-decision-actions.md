# T112 — Add updateTask and updateDecision server actions with edge diffing

## Attempt 1
**Approach:** Add updateTask server action in src/app/tasks/actions.ts with edge diffing for depends_on and constrains edges, and updateDecision server action in src/app/decisions/actions.ts. Reuse existing updateEntity, createEdge, deleteEdge from src/lib/supabase.ts.
**Result:** Success

Changes:
- `src/app/tasks/actions.ts`: Added `TaskUpdateInput` interface and `updateTask()` server action. Fetches current entity to merge attributes, calls `updateEntity()`, then diffs dependency edges (depends_on where source_id = task) and constrains edges (constrains where target_id = task) — deleting removed edges and creating added ones. Returns refreshed data via `fetchTaskDetail()`.
- `src/app/decisions/actions.ts`: Added `DecisionUpdateInput` interface and `updateDecision()` server action. Fetches current entity to preserve feedback_log and other existing attributes, merges in updated statement/rationale/success_criteria, calls `updateEntity()`. No edge diffing needed. Returns refreshed data via `fetchDecisionDetail()`.

All 229 tests pass.
