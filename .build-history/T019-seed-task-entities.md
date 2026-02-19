# T019 — Seed entities: all tasks T001-T047 as task-type entities

## Attempt 1
**Approach:** INSERT 47 task entities with instructions and priority. Create contains edges (App Builder→task) and depends_on edges matching tasks.md dependency graph. Per D005, D027.

**What was done:**
1. Inserted 47 task entities (T001-T047) with template_id=tmpl_task, status=pending
2. Each has attributes: instructions (from tasks.md), priority (critical/high/medium/low)
3. Created 47 contains edges: App Builder → each task
4. Created 73 depends_on edges matching all dependency relationships from tasks.md
5. IDs: ent_t001 through ent_t047, short_ids: T001-T047

**Result:** Success
