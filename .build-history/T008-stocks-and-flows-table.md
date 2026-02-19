# T008 — Apply migration: stocks_and_flows table

## Attempt 1
**Approach:** Use Supabase MCP `apply_migration` to create stocks_and_flows table per Systems Framework schema. FK to entities. Composite indexes for time-series queries. RLS enabled.

**What was done:**
1. Applied migration `create_stocks_and_flows` via MCP
2. Columns: id (TEXT PK), company_id, entity_id (FK → entities), stock_name, level (NUMERIC), unit, flows (JSONB), period_start (TIMESTAMPTZ), period_end (TIMESTAMPTZ), source_type, source_ref, created_at (BIGINT)
3. Indexes: (entity_id, stock_name, created_at DESC), (company_id, created_at DESC), (period_start, period_end)
4. RLS enabled with permissive policies

**Result:** Success
