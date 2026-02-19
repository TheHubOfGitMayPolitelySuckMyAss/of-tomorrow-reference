# T006 — Apply migration: process_templates table

## Attempt 1
**Approach:** Use Supabase MCP `apply_migration` to create process_templates table per Systems Framework schema. UNIQUE on (company_id, slug, version). Self-FK for parent_id. RLS enabled.

**What was done:**
1. Applied migration `create_process_templates` via MCP
2. Columns: id (TEXT PK), company_id, name, slug, description, purpose, steps (JSONB), feedback_loops (JSONB), required_certifications (JSONB), default_guardrails (JSONB), is_sop (BOOLEAN), sop_confidence (NUMERIC), version (INTEGER), parent_id (self-FK), performance (JSONB), config (JSONB), created_at (BIGINT), updated_at (BIGINT)
3. UNIQUE constraint on (company_id, slug, version)
4. Index on company_id
5. RLS enabled with permissive policies

**Result:** Success
