# T043 — Build graph visualization page

## Attempt 1
**Approach:** Build an interactive graph visualization page using @xyflow/react (React Flow). The page follows the existing three-file pattern (page.tsx + actions.ts + client component). Entities become nodes colored by template type and sized by connection count. Edges are styled by edge_behavior. Features include filter by template/status/edge type, zoom, pan, search, and click-through to entity detail pages.

**Key decisions:**
- Use @xyflow/react for the graph library (mature, React-native, supports zoom/pan/click natively)
- Fetch all entities and edges in one pass (graph needs complete dataset)
- Add `listAllEdges()` helper to supabase.ts for bulk edge fetching
- Cluster layout by template type, computed client-side
- Real-time subscriptions for live updates

**Changes made:**
1. `package.json` — Added `@xyflow/react` dependency
2. `src/lib/supabase.ts` — Added `listAllEdges()` helper for bulk edge fetching
3. `src/app/graph/actions.ts` — Created server actions: `fetchGraphData()` fetches entities, edges, all templates, and Supabase config in parallel
4. `src/app/graph/graph-client.tsx` — Created "use client" component with:
   - Interactive React Flow canvas with dark theme
   - Nodes colored by entity template (using template.color), sized by connection count
   - Edges styled by edge_behavior: green=reinforcing, amber=balancing, dashed-red=constraining, animated-violet=triggering
   - Filter controls: search, template type, status, edge type with reset button
   - Color-coded legend for node templates and edge behaviors
   - MiniMap, Controls, Background components
   - Click node → navigates to `/entities/{id}` detail page
   - Real-time Supabase subscriptions for entities and edges
   - Zoom (0.1x to 3x), pan, drag nodes, fit-view on load
5. `src/app/graph/page.tsx` — Updated stub to server component pattern with error handling

**Verification:**
- TypeScript: No errors in changed files (pre-existing watcher.test.ts type-only error unrelated)
- Tests: 73/74 pass (1 pre-existing failure in embeddings.test.ts due to missing config in worktree)
- Build: `next build` succeeds, `/graph` route compiles as static page

**Result:** Success
