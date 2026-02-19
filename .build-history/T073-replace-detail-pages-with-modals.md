# T073 — Replace task and decision detail pages with modals

## Attempt 1
**Approach:** Convert /tasks/[id] and /decisions/[id] detail pages into a shared modal component rendered on the respective list pages. The modal will support a navigation stack for cross-links between tasks and decisions (clicking a decision ref from a task detail opens that decision in the same modal with back navigation). Steps: (1) Install shadcn Dialog, (2) Merge detail server actions into parent actions.ts files, (3) Create src/components/detail-modal.tsx with stack-based navigation, (4) Update list pages to open modals on row click, (5) Update dashboard decision links, (6) Delete [id] route directories.
**Result:** Success

Changes made:
- Installed shadcn Dialog component (`src/components/ui/dialog.tsx`)
- Merged `fetchTaskDetail()` and related types from `src/app/tasks/[id]/actions.ts` into `src/app/tasks/actions.ts`
- Merged `fetchDecisionDetail()` and related types from `src/app/decisions/[id]/actions.ts` into `src/app/decisions/actions.ts`
- Created `src/components/detail-modal.tsx` — shared modal component with:
  - Navigation stack for cross-links (task → decision → task, with back button)
  - Task detail content (instructions, deps, decision refs, build log, notes)
  - Decision detail content (rationale, success criteria, constrained tasks, feedback, notes)
  - Real-time Supabase subscription for live updates
  - Loading and error states
  - Escape key / click-outside dismissal via Radix Dialog
- Updated `src/app/tasks/tasks-client.tsx` — row click opens DetailModal instead of navigating to /tasks/[id]
- Updated `src/app/decisions/decisions-client.tsx` — row click opens DetailModal instead of navigating to /decisions/[id]
- Updated `src/app/dashboard/dashboard-client.tsx` — "Decisions Needing Attention" items open DetailModal instead of linking to /decisions/[id]
- Deleted `src/app/tasks/[id]/` directory (page.tsx, actions.ts, task-detail-client.tsx)
- Deleted `src/app/decisions/[id]/` directory (page.tsx, actions.ts, decision-detail-client.tsx)
- Removed unused `useRouter`/`Link` imports from updated files
- All 203 tests pass, TypeScript compiles cleanly (pre-existing push.ts error unrelated)
