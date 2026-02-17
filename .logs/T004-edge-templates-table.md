# T004 — Apply migration: edge_templates table

## Attempt 1
**Approach:** Use Supabase MCP `apply_migration` to create edge_templates table per Systems Framework schema. UNIQUE on (company_id, slug). RLS enabled.

**What was done:**
1. Applied migration `create_edge_templates` via MCP
2. Columns: id (TEXT PK), company_id, name, slug, description, source_template_ids (JSONB), target_template_ids (JSONB), attribute_schema (JSONB), edge_behavior (TEXT), trigger_config (JSONB), max_outgoing (INTEGER), max_incoming (INTEGER), config (JSONB), created_at (BIGINT), updated_at (BIGINT)
3. UNIQUE constraint on (company_id, slug)
4. Index on company_id
5. RLS enabled with permissive policies

**Result:** Success
