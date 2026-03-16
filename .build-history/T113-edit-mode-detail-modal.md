# T113 — Add edit mode to detail modal with TaskEditForm and DecisionEditForm

## Attempt 1
**Approach:** Create TaskEditForm and DecisionEditForm components, then wire edit mode into the existing DetailModal. TaskEditForm reuses the multi-select pattern from AddTaskModal for dependencies and decision references. DecisionEditForm is simpler with text inputs and status select. DetailModal gets isEditing state with isEditingRef to prevent real-time subscription refreshes during editing. Edit button shown only for non-completed tasks and non-active decisions.
**Result:** Success

### Changes
- **src/components/task-edit-form.tsx** (new, ~240 lines): Client component with form fields for title, status, priority, phase, instructions, dependencies multi-select, and decision references multi-select. Calls updateTask() server action from T112. Pre-populates from TaskDetailData.
- **src/components/decision-edit-form.tsx** (new, ~120 lines): Client component with form fields for statement, status, rationale, and success criteria. Calls updateDecision() server action from T112. Pre-populates from DecisionDetailData.
- **src/components/detail-modal.tsx**: Added isEditing state + isEditingRef. Edit button in DialogHeader when canEdit (task status !== completed, decision status !== active). Conditionally renders edit forms vs view content. Resets editing on modal close, navigation, save, and cancel. Guards real-time subscription refresh during editing.
