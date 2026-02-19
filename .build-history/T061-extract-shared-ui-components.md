# T061 — Extract shared UI components

## Attempt 1
**Approach:** Extract duplicated StatusBadge, formatDateTime, formatRelativeTime from dashboard-client.tsx, entities-client.tsx, logs-client.tsx into shared files: src/components/status-badge.tsx and src/lib/format-utils.ts. Update all existing files to import from the shared location. Verify no duplicate definitions remain. Run npm run build and npm test.
**Result:** Success

Created two shared files:
- `src/components/status-badge.tsx` — Canonical StatusBadge component with all status variants (active, completed, done, pending, draft, in_progress, executing, hypothesis, failed, killed, rejected, challenged, revised, ab_testing)
- `src/lib/format-utils.ts` — Exports `formatDateTime(epochMs)` and `formatRelativeTime(epochMs)`

Updated 12 files to use shared imports and removed duplicate definitions:
1. `src/app/dashboard/dashboard-client.tsx` — removed StatusBadge, formatDateTime, formatRelativeTime
2. `src/app/entities/entities-client.tsx` — removed StatusBadge, formatDateTime, unused Badge import
3. `src/app/logs/logs-client.tsx` — removed StatusBadge, formatDateTime
4. `src/app/processes/processes-client.tsx` — removed StatusBadge, formatDateTime, unused Badge import
5. `src/app/processes/[id]/process-detail-client.tsx` — removed StatusBadge, formatDateTime, statusVariants map
6. `src/app/entities/[id]/entity-detail-client.tsx` — removed StatusBadge, formatDateTime, statusVariants map
7. `src/app/stocks/stocks-client.tsx` — removed formatDateTime, formatRelativeTime
8. `src/app/feedback-loops/feedback-loops-client.tsx` — removed formatDateTime, formatRelativeTime
9. `src/app/process-templates/[id]/process-template-editor-client.tsx` — removed formatDateTime
10. `src/app/process-templates/process-templates-client.tsx` — removed formatDateTime
11. `src/app/entity-templates/[id]/entity-template-editor-client.tsx` — removed formatDateTime
12. `src/app/entity-templates/entity-templates-client.tsx` — removed formatDateTime

Note: `settings-client.tsx` has a different `StatusBadge({ ok, label })` component (different interface entirely — boolean health check vs string status) — left as-is.

Build compiles successfully. Pre-existing TS error in push.ts:114 unrelated to this change. All 202 tests pass.
