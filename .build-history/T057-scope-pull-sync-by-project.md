# T057 — Scope pull-sync by project_id via contains edges

## Attempt 1
**Approach:** Modify pull-sync to read project_id from config, fetch contains edges from the project entity to build a set of scoped entity IDs, then filter all entity and edge queries to only include entities belonging to the project.

**Changes:**
- `src/sync/pull.ts`: Added project scoping logic at the top of `pullSync()`:
  1. Read `project_id` from config
  2. Fetch `contains` edges where `source_id = projectId` to get the set of entity IDs in this project
  3. Filter decision and task entity results to only include entities in that set
  4. Filter depends_on, serves, and constrains edges to only include edges where both source and target are in the scoped set
- `tasks.md`: Added T057 entry (unchecked)
- `decisions.md`: Added D035 entry (short_id scoping decision)

**Verification:**
- `npx tsc --noEmit` — no errors in pull.ts
- `npx tsx src/sync/pull.ts` — output: 33 decisions, 57 tasks, 90 id-map entries
- Grep for platform content confirmed zero leakage (no `plt_` IDs, no platform-only decisions/tasks)
- Before fix: pull-sync was pulling in all 56 platform entities alongside the 90 app-builder entities

**Result:** Success
