# T037 — Build entity creation forms with dynamic schema rendering

## Attempt 1
**Approach:** Build dynamic form rendering from entity template attribute_schema. Implementation plan:

1. Create `/entities/new` page route with template selector
2. Build `SchemaFormField` component that maps primitive types to inputs:
   - string → text input (textarea for long text fields)
   - number → number input
   - boolean → checkbox
   - date → date picker input
   - url → url input
   - image/video/audio/file → file upload
   - enum → select dropdown
   - Nested objects → expandable sections
   - Arrays → add/remove item controls with inline object editing
3. Build `EntityCreateForm` client component with:
   - Template selection dropdown
   - Dynamic attribute form from template.attribute_schema
   - Name field
   - Status selection from template.lifecycle_states
   - Auto-assign next short_id (query max existing for template type)
   - Validation via schema-validator before submit
   - File upload via file-storage for large payloads
   - Hypothesis field when template requires_prediction
4. Add bulk creation via markdown textarea tab (parses -, *, 1. list syntax)
5. Add "Create" button to entity list page
6. Server actions for entity creation and short_id generation

**Result:** Success

### Files Created
- `src/app/entities/new/page.tsx` — Server component page route
- `src/app/entities/new/actions.ts` — Server actions: `fetchTemplatesForCreate`, `generateNextShortId`, `createNewEntity`, `bulkCreateEntities`
- `src/app/entities/new/entity-create-client.tsx` — Client component with single/bulk mode toggle, template selection, dynamic form, validation
- `src/components/schema-form-field.tsx` — Recursive `SchemaFormField` component mapping all primitive types to form inputs, plus `ArrayField`, `ObjectField`, `ObjectFieldInline` for nested structures
- `src/app/entities/new/actions.test.ts` — 6 tests for `generateNextShortId` and `createNewEntity`

### Files Modified
- `src/app/entities/entities-client.tsx` — Added "Create" button in header linking to `/entities/new`

### Verification
- `tsc --noEmit`: passes (only pre-existing watcher.test.ts error)
- `vitest run`: 73 passed, 1 pre-existing failure (embeddings config)
- `next build`: compiles successfully, `/entities/new` route generated
