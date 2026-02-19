# T075 — Tasks page: fix sort order, add task creation modals

## Attempt 1
**Approach:** Fix three things: (1) Change server-side query ordering from `created_at DESC` to `short_id ASC` so pagination works correctly with T-number ordering. (2) Add "Add Task" modal with fields for title, instructions, phase, priority, dependencies (multi-select), decision references (multi-select). (3) Add "Bulk Add" modal accepting tasks.md markdown format with live validation preview and confirm to save. Server actions create task entities with contains edges from project, depends_on edges, and constrains edges.
**Result:** Success

### Changes Made

**Sort order fix** (`src/app/tasks/actions.ts`):
- Changed `fetchTasks()` query ordering from `.order("created_at", { ascending: false })` to `.order("short_id", { ascending: true })` so pagination starts at T001 and goes ascending. Client-side numeric sort is still applied as a safety net within each page.

**Server actions** (`src/app/tasks/actions.ts`):
- `fetchTasksForSelect()` — lightweight query returning {id, short_id, name} for dependency multi-select
- `fetchDecisionsForSelect()` — same for decision reference multi-select
- `createTask(input)` — creates task entity with auto-assigned next short_id, contains edge from project, depends_on edges for deps, constrains edges for decision refs
- `bulkCreateTasks(parsedTasks)` — batch creates tasks from parsed markdown, resolves cross-references within the batch, creates all edges
- `getNextShortId()` — finds highest existing T-number and returns next sequential one

**Markdown parser** (`src/app/tasks/parse-tasks.ts`):
- `parseTasksMarkdown(markdown)` — parses tasks.md format into structured ParsedTask objects
- Handles: checkbox + bold short_id + title, indented refs/deps lines, instruction text
- Validates short_id format (must be T followed by digits)
- Extracted to separate file (not "use server") so it can be imported by client components

**Add Task modal** (`src/app/tasks/add-task-modal.tsx`):
- Form fields: title (required), instructions (textarea), priority (select), phase (select from existing phases)
- Dependencies: searchable dropdown selecting from all existing tasks, shown as removable badges
- Decision references: searchable dropdown selecting from all existing decisions, shown as removable badges
- Calls `createTask()` server action on save

**Bulk Add modal** (`src/app/tasks/bulk-add-modal.tsx`):
- Textarea accepting tasks.md markdown format with placeholder example
- Live parsing on change using `parseTasksMarkdown()`
- Validation preview showing parsed tasks with error highlighting
- Badge showing valid/error count
- Confirm button saves all valid tasks, shows result feedback
- Auto-closes on full success after 1.5s delay

**Tasks page integration** (`src/app/tasks/tasks-client.tsx`):
- Added "Add Task" and "Bulk Add" buttons in upper-right header area
- Wired modal open/close state
- Real-time subscription auto-refreshes list when new tasks are created

### Tests
- All 203 existing tests pass
- Turbopack compiled successfully (pre-existing push.ts TS error unrelated to these changes)
