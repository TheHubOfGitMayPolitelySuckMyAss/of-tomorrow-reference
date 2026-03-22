# T119 — Change default sort to updated_at DESC on Tasks and Decisions pages

## Attempt 1
**Approach:** Change the `sortedTasks` and `sortedDecisions` useMemo comparators in both `tasks-client.tsx` and `decisions-client.tsx` from short_id number parsing to `updated_at` timestamp comparison (descending).
**Result:** Success

### Changes
- `src/app/tasks/tasks-client.tsx`: Changed sort from parsing short_id T-number to comparing `updated_at` timestamps descending. Most recently updated tasks now appear first.
- `src/app/decisions/decisions-client.tsx`: Same change — sort by `updated_at` DESC instead of D-number DESC.

Both use simple numeric comparison (`b.entity.updated_at - a.entity.updated_at`) since `updated_at` is stored as BIGINT (Unix epoch ms). TypeScript compiles clean. Column headers remain clickable for manual sort override via existing sort infrastructure.
