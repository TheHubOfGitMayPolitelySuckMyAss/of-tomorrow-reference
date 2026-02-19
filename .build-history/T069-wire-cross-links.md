# T069 — Wire cross-links between tasks and decisions

## Attempt 1
**Approach:** Verify that cross-links between task and decision detail pages are properly wired with Next.js Link components for client-side navigation, and confirm bidirectional navigation works.
**Result:** Success

Cross-links were already fully implemented by T063 (task detail page) and T065 (decision detail page):

1. **Task → Decision** (`task-detail-client.tsx:179-196`): Decision references render as `<Link href={/decisions/${dec.id}}>` with short_id, statement/name, and status badge. Data fetched via constrains edges (decision→task) and serves edges (task→decision) in `tasks/[id]/actions.ts:140-155`.

2. **Decision → Task** (`decision-detail-client.tsx:141-155`): Constrained tasks render as `<Link href={/tasks/${task.id}}>` with short_id, name, and status badge. Data fetched via constrains edges (decision→task) in `decisions/[id]/actions.ts:59-66`.

3. **Bidirectional navigation**: Click a decision ref from task detail → navigates to `/decisions/[id]` → click a constrained task → navigates to `/tasks/[id]` → returns to original task (or any task). All using Next.js `Link` component for client-side navigation.

No code changes were needed — the implementation was complete.
