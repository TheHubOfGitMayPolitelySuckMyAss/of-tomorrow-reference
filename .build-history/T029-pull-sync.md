# T029 — Build pull-sync (src/sync/pull.ts)

## Attempt 1
**Approach:** Fetch task/decision entities and dependency edges from Supabase. Generate tasks.md and decisions.md. Write id-map.json. Standalone executable.

**What was done:**
1. Created src/sync/pull.ts with pullSync() function
2. Fetches decisions (tmpl_decision) and tasks (tmpl_task) by company_id
3. Fetches depends_on, serves, constrains edges for dependency/ref resolution
4. Generates decisions.md with rationale from attributes
5. Generates tasks.md grouped by phase with checkbox state, deps, refs, instructions
6. Creates .logs/ directory if missing
7. Writes id-map.json mapping short_id → id (79 entries)
8. Standalone: `npx tsx src/sync/pull.ts` — tested successfully
9. Generated 32 decisions and 47 tasks with correct dependency graph

**Result:** Success
