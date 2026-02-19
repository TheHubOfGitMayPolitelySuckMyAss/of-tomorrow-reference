# T018 — Seed entities: all decisions D001-D032 as decision-type entities

## Attempt 1
**Approach:** INSERT 32 decision entities from decisions.md with statement, rationale, success_criteria. Create contains edges from App Builder. Per D005, D026.

**What was done:**
1. Inserted 32 decision entities (D001-D032) with template_id=tmpl_decision, status=active
2. Each has attributes: statement, rationale, success_criteria from decisions.md
3. Created 32 contains edges: App Builder → each decision
4. IDs: ent_d001 through ent_d032, short_ids: D001-D032

**Result:** Success
