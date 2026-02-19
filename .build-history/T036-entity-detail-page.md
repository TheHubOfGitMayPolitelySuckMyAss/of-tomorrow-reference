# T036 — Build entity detail page

## Attempt 1
**Approach:** Build the entity detail page at `/entities/[id]` with:
- Server component that fetches entity, template, edges, and history
- Client component with sections for:
  - Header with name, type badge, status badge, and status transition select (with prediction guard)
  - Dynamic attribute rendering from template schema
  - Learning loop fields (hypothesis, prediction, result, delta, decision, adjusted_variable)
  - Input/output data with file download for large payloads
  - Entity history timeline
  - Connected edges grouped by edge template type
  - Note creation (note entity + annotates edge)
- Server actions for status updates, note creation, and data fetching

**Result:** Success

### Files created:
1. `src/app/entities/[id]/page.tsx` — Server component, fetches all data via actions, passes to client
2. `src/app/entities/[id]/actions.ts` — Server actions:
   - `fetchEntityDetail()` — Fetches entity, template, edges, edge templates, connected entities, history
   - `updateEntityStatus()` — Status transition with prediction guard enforcement (D007)
   - `createNote()` — Creates note entity + annotates edge (D012)
3. `src/app/entities/[id]/entity-detail-client.tsx` — Client component with:
   - Header: short_id, name, template type (colored), created/updated timestamps
   - Status transition: Select dropdown with lifecycle states, prediction guard enforcement, error display
   - Attributes: Dynamic rendering from template `attribute_schema` (objects, arrays, URLs, booleans, dates)
   - Learning Loop: Hypothesis, prediction (immutable), result, delta, decision badge, adjusted variable
   - Input/Output Data: Inline rendering or file download button for large payloads (D030)
   - Notes: Create form with Cmd+Enter shortcut, existing notes from annotates edges (D012)
   - Connected Edges: Grouped by edge template type with direction labels and entity links
   - History Timeline: Status changes with badges and attribute diffs
   - Details sidebar: Assignee, version, parent link, created by, template info, guardrails
   - Real-time subscription via Supabase channel on entity and edges
   - Responsive two-column layout (2/3 content + 1/3 sidebar on desktop)
4. `src/components/ui/textarea.tsx` — shadcn/ui Textarea component for notes

### Build verification:
- `npm run build` — Compiled successfully, `/entities/[id]` registered as dynamic route
- `npx tsc --noEmit` — No errors in new files (pre-existing watcher.test.ts error only)
- `npx vitest run` — 67/68 tests pass (1 pre-existing failure in embeddings.test.ts)

### Decisions enforced:
- D005: Everything is an entity — generic detail page works for any template type
- D007: Prediction guard on status transitions via `canTransitionStatus()`
- D012: Notes as entities with annotates edges
- D017: Next.js App Router with server actions
- D030: File download for large payloads via `isFileReference()` check
- D032: Dark theme styling throughout
