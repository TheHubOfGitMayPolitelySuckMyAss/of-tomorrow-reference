# T011 — Add entity_history table and trigger

## Attempt 1
**Approach:** Create entity_history table with entity_id, status change tracking, attribute diffs. Add Postgres trigger on entities UPDATE/DELETE to auto-capture history. Skip timestamp-only changes. RLS enabled.

**What was done:**
1. Applied migration `create_entity_history_and_trigger` via MCP
2. Columns: id (TEXT PK), entity_id, company_id, old_status, new_status, attribute_diff (JSONB), changed_by, changed_at (TIMESTAMPTZ)
3. Index on (entity_id, changed_at DESC) and company_id
4. RLS enabled (select + insert only — history is append-only)
5. Trigger function `fn_entity_history_trigger()`:
   - On UPDATE: captures status and attribute changes, skips timestamp-only updates
   - On DELETE: records deletion with old values
6. Applied fix migration `fix_entity_history_fk` — removed FK constraint on entity_id so history persists as audit log even after entity deletion (CASCADE was preventing delete trigger from inserting)
7. Verified: test entity created, updated (draft→active), deleted — both history records captured correctly

**Result:** Success
