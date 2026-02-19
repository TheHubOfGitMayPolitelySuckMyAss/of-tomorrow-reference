# T002 — Apply migration: entity_templates table

## Attempt 1
**Approach:** Use Supabase MCP `apply_migration` to create entity_templates table with all columns from the Systems Framework schema. Enable RLS with company_id policies. ULID for PK, BIGINT for timestamps, JSONB for schema fields.

**What was done:**
1. Applied migration `create_entity_templates` via MCP
2. Columns: id (TEXT PK), company_id, name, slug, description, attribute_schema (JSONB), input_schema (JSONB), output_schema (JSONB), lifecycle_states (JSONB), icon, color, config (JSONB), requires_prediction (BOOLEAN), has_guardrails (BOOLEAN), created_at (BIGINT), updated_at (BIGINT)
3. UNIQUE constraint on (company_id, slug)
4. Index on company_id
5. RLS enabled with permissive policies (to be tightened when auth is configured)
6. Verified with test INSERT/SELECT/DELETE — timestamps auto-populate correctly

**Result:** Success
