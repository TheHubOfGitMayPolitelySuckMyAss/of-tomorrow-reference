# T005 — Apply migration: edges table

## Attempt 1
**Approach:** Use Supabase MCP `apply_migration` to create edges table per Systems Framework schema. FKs to edge_templates and entities. UNIQUE on (template_id, source_id, target_id). RLS enabled.

**What was done:**
1. Applied migration `create_edges` via MCP
2. Columns: id (TEXT PK), company_id, template_id (FK → edge_templates), source_id (FK → entities), target_id (FK → entities), attributes (JSONB), status, sort_order (INTEGER), created_at (BIGINT), updated_at (BIGINT)
3. UNIQUE constraint on (template_id, source_id, target_id)
4. Indexes on company_id, source_id, target_id, template_id
5. RLS enabled with permissive policies

**Result:** Success
