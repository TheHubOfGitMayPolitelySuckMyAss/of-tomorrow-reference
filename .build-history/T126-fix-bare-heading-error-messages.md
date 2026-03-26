# T126 — Fix bare heading error messages showing empty identifier in bulk create

## Attempt 1
**Approach:** Replace `task.short_id` and `decision.short_id` with fallback to title/statement in error messages at three locations.
**Result:** Success

### Changes
- `src/app/tasks/actions.ts:655` — Changed `task.short_id` to `task.short_id || task.title` in validation error message
- `src/app/tasks/actions.ts:726` — Changed `task.short_id` to `task.short_id || task.title` in catch block error message
- `src/app/decisions/actions.ts:381` — Changed `decision.short_id` to `decision.short_id || decision.statement` in catch block error message (matching the pattern already used at line 343)

All 269 tests pass.
