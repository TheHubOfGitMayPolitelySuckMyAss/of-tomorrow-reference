# T080 — Polish: hover states, dependency tooltips, markdown rendering

## Attempt 1
**Approach:**
1. Add visible hover states to all clickable table rows in Tasks, Decisions, and Build History (subtle background highlight + pointer cursor)
2. Add tooltips to dependency badge chips on the Tasks list — hover shows dependency task title
3. Render markdown properly in build history content across all views (task modals, build history panel) — use a lightweight regex-based markdown renderer

**Result:** Success

**Details:**
- **Hover states**: Added `hover:bg-muted` class to clickable `TableRow` elements in `tasks-client.tsx` and `decisions-client.tsx`. The base `TableRow` has `hover:bg-muted/50` (very subtle); the override uses `hover:bg-muted` (more visible). Build history sidebar items already had `hover:bg-accent/50` with `cursor-pointer`.

- **Dependency tooltips**: Wrapped each dependency `Badge` in `DepBadges` component with shadcn Tooltip (which was built but unused). Tooltips show `{short_id}: {name}` on hover. Added `TooltipProvider` wrapper to the component. The tooltip data (`dep.name`) was already being fetched in the server action but not displayed.

- **Markdown rendering**: Created `src/components/simple-markdown.tsx` — a lightweight regex-based renderer supporting `**bold**`, `*italic*`, `` `inline code` ``, unordered lists (`- item`), ordered lists (`1. item`), and line breaks. No external dependency needed. Applied to build history content in both `build-client.tsx` (sidebar attempt details) and `detail-modal.tsx` (modal build log). Replaces plain `whitespace-pre-wrap` `<p>` tags with `<SimpleMarkdown>` component.

**Files changed:**
- `src/components/simple-markdown.tsx` (new) — lightweight markdown renderer
- `src/app/tasks/tasks-client.tsx` — added tooltip imports, wrapped dep badges with tooltips, enhanced hover state
- `src/app/decisions/decisions-client.tsx` — enhanced hover state on table rows
- `src/app/build/build-client.tsx` — replaced plain text with SimpleMarkdown in attempt details
- `src/components/detail-modal.tsx` — replaced plain text with SimpleMarkdown in build log attempts

**Testing:** All 204 tests pass. Build has one pre-existing TypeScript error in `push.ts:114` (unrelated to this task).
