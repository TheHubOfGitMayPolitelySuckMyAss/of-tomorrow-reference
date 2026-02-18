# T046 — Build process template editor

## Attempt 1
**Approach:** Build a process template editor with:
1. Process template list page at `/process-templates` with table view of all templates
2. Process template editor at `/process-templates/[id]` with:
   - Visual drag-and-drop step editor (reorder steps via drag or up/down buttons)
   - Entity template selection per step via dropdown
   - Static and LLM routing config per step with routing prompt textarea
   - I/O schema compatibility overview (shows input/output schema presence per step)
   - Version management: fork (create new version from parent), compare versions side-by-side, promote to SOP
3. Server actions for CRUD operations on process_templates
4. Sidebar navigation link ("Templates" with ClipboardList icon)

Following established patterns: server component + client component + actions.ts

**Result:** Success

**Files created/modified:**
- `src/app/process-templates/actions.ts` — Server actions: fetchProcessTemplatesList, getSupabaseConfig
- `src/app/process-templates/page.tsx` — Server component for list page
- `src/app/process-templates/process-templates-client.tsx` — Client component: sortable table of templates with name, slug, version, step count, SOP status, updated date
- `src/app/process-templates/[id]/actions.ts` — Server actions: fetchProcessTemplateDetail, updateProcessTemplate, forkProcessTemplate, promoteToSop
- `src/app/process-templates/[id]/page.tsx` — Server component for editor page
- `src/app/process-templates/[id]/process-template-editor-client.tsx` — Full editor with:
  - Basic info editing (name, description, purpose)
  - Drag-and-drop step editor with StepCard components
  - Entity template selection per step
  - Routing type toggle (static/LLM) with routing prompt editor
  - Step flow visualization (inline arrows)
  - Feedback loop slug editor
  - SOP config (is_sop toggle + confidence threshold)
  - I/O schema compatibility overview
  - Version history with side-by-side comparison
  - Fork and Promote to SOP actions
  - Dirty tracking with save button
  - Real-time subscription for version updates
- `src/components/app-sidebar.tsx` — Added "Templates" nav link with ClipboardList icon

**Verification:**
- TypeScript: 0 new errors (all pre-existing: graph-client.tsx missing @xyflow/react, watcher.test.ts)
- Build: Only pre-existing graph-client.tsx errors
- Tests: 73 passed, 1 pre-existing failure (embeddings test, missing config in worktree)
