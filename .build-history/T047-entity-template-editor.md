# T047 — Build entity template editor

## Attempt 1
**Approach:** Build entity template editor following the process template editor pattern from T046. Create:
1. Entity templates list page at `/entity-templates` with sortable table, real-time subscription
2. Entity template editor at `/entity-templates/[id]` with:
   - JSON Schema visual builder for attribute_schema, input_schema, output_schema
   - Primitive type dropdown (string, number, boolean, date, url, image, video, audio, file, object, array)
   - Lifecycle state editor (name, is_executing, is_terminal)
   - Form preview using existing SchemaFormField component
   - Basic info editing (name, slug, description, icon, color, requires_prediction, has_guardrails)
3. Add "Entity Templates" nav item to sidebar
4. Server actions for CRUD operations

**Result:** Success

### Files Created/Modified

**New files:**
- `src/app/entity-templates/actions.ts` — Server actions: fetchEntityTemplatesList, getSupabaseConfig
- `src/app/entity-templates/page.tsx` — Server component for list page
- `src/app/entity-templates/entity-templates-client.tsx` — Client list page with sortable table, real-time subscription, template counts (attrs, lifecycle states, prediction status)
- `src/app/entity-templates/[id]/actions.ts` — Server actions: fetchEntityTemplateDetail, updateEntityTemplate
- `src/app/entity-templates/[id]/page.tsx` — Server component for editor page
- `src/app/entity-templates/[id]/entity-template-editor-client.tsx` — Full editor with:
  - **SchemaBuilder** — Visual JSON Schema editor for attribute/input/output schemas. Each property row shows field name (monospace input), type dropdown (all 11 types), required checkbox, delete button. Expandable to show description, enum values, array items type, and nested object properties.
  - **LifecycleEditor** — Grid-based state editor with name, is_executing checkbox, is_terminal checkbox per state
  - **FormPreview** — Uses existing SchemaFormField component to render live preview of how the form will look for each schema
  - **Summary sidebar** — Field counts, prediction/guardrails status, lifecycle flow visualization
  - Dirty tracking, save with spinner/checkmark, real-time subscription, back navigation

**Modified files:**
- `src/components/app-sidebar.tsx` — Added "Entity Templates" nav item with FileJson icon at `/entity-templates`

### Verification
- TypeScript check: 0 errors in entity-templates files (pre-existing errors in graph page from missing @xyflow/react)
- Next.js build: 0 errors from entity-templates files
