# T058 — Create project_entities and project_edges Postgres views

## Attempt 1
**Approach:** Create two Postgres views via `apply_migration`:
1. `project_entities` — joins entities through contains edges from project-type entities, adding a `project_id` column. Entities in multiple projects get one row per project.
2. `project_edges` — includes edges where both source and target belong to the same project (via project_entities), adding `project_id`. Excludes the contains edges that define project membership.

Templates remain unscoped (company-wide).

**Migrations applied:**
1. `create_project_entities_and_project_edges_views` — CREATE OR REPLACE VIEW for both views
2. `set_project_views_security_invoker` — ALTER VIEW to set `security_invoker = on` (fixes Supabase security advisor warning about SECURITY DEFINER views)

**View definitions:**

`project_entities`:
```sql
SELECT e.*, contain_edge.source_id AS project_id
FROM entities e
JOIN edges contain_edge ON contain_edge.target_id = e.id
  AND contain_edge.template_id = 'etmpl_contains'
JOIN entities project_entity ON contain_edge.source_id = project_entity.id
  AND project_entity.template_id = 'tmpl_project';
```

`project_edges`:
```sql
SELECT e.*, pe_src.project_id AS project_id
FROM edges e
JOIN project_entities pe_src ON e.source_id = pe_src.id
JOIN project_entities pe_tgt ON e.target_id = pe_tgt.id
  AND pe_tgt.project_id = pe_src.project_id
WHERE e.template_id != 'etmpl_contains';
```

**Verification:**

| View | P001 (App Builder) | P002 (Platform) |
|------|-------------------|-----------------|
| `project_entities` | 93 | 55 |
| `project_edges` | 190 | 100 |

- Counts match baseline raw queries exactly
- Filtering by `project_id` works correctly
- All original entity/edge columns preserved, `project_id` column added
- No entities currently belong to multiple projects (edge case handled by design)
- Security advisor: no new warnings introduced (SECURITY INVOKER set)

**Result:** Success
