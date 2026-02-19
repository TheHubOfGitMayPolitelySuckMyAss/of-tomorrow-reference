# T009 — Apply migration: feedback_loop_templates table

## Attempt 1
**Approach:** Use Supabase MCP `apply_migration` to create feedback_loop_templates table per Systems Framework schema. UNIQUE on (company_id, slug, version). Self-FK for parent_id. RLS enabled.

**What was done:**
1. Applied migration `create_feedback_loop_templates` via MCP
2. Columns: id (TEXT PK), company_id, name, slug, description, loop_type (TEXT), observation (JSONB), evaluation_criteria (TEXT), available_actions (JSONB), data_to_include (JSONB), min_confidence (NUMERIC), is_active (BOOLEAN), version (INTEGER), parent_id (self-FK), config (JSONB), created_at (BIGINT), updated_at (BIGINT)
3. UNIQUE constraint on (company_id, slug, version)
4. Index on company_id
5. RLS enabled with permissive policies

**Result:** Success
