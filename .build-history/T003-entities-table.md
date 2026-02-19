# T003 — Apply migration: entities table

## Attempt 1
**Approach:** Use Supabase MCP `apply_migration` to create entities table with all columns from the Systems Framework schema. FK to entity_templates. Indexes on company_id, template_id, status, short_id, parent_id. GIN index on attributes. RLS enabled.

**What was done:**
1. Applied migration `create_entities` via MCP
2. Columns: id (TEXT PK), company_id, template_id (FK → entity_templates), name, short_id (UNIQUE), status, attributes (JSONB), input_data (JSONB), output_data (JSONB), hypothesis, prediction (JSONB), result (JSONB), delta (JSONB), decision, adjusted_variable, guardrail_metrics (JSONB), assignee_type, assignee_id, version (INTEGER), parent_id (self-FK), stock_observations (JSONB), created_at (BIGINT), updated_at (BIGINT), created_by
3. Indexes on company_id, template_id, status, short_id, parent_id
4. GIN index on attributes for JSONB queries
5. RLS enabled with permissive policies

**Result:** Success
