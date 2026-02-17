# T007 — Apply migration: processes table

## Attempt 1
**Approach:** Use Supabase MCP `apply_migration` to create processes table per Systems Framework schema. FK to process_templates and entities. Indexes on company_id, template_id, status, parent_entity_id. RLS enabled.

**What was done:**
1. Applied migration `create_processes` via MCP
2. Columns: id (TEXT PK), company_id, template_id (FK → process_templates), template_version (INTEGER), name, current_step_id, step_state (JSONB), status, completion_pct (NUMERIC), handoff_notes, hypothesis, prediction (JSONB), result (JSONB), delta (JSONB), decision, parent_entity_id (FK → entities), created_at (BIGINT), updated_at (BIGINT), started_at (BIGINT), completed_at (BIGINT)
3. Indexes on company_id, template_id, status, parent_entity_id
4. RLS enabled with permissive policies

**Result:** Success
