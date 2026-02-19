# T050 — Harden Supabase client with company_id scoping

## Attempt 1
**Approach:** Fix security gaps in src/lib/supabase.ts:
1. Add `.eq("company_id", companyId())` to getEntity(), deleteEntity(), updateEntity(), deleteEdge() — all currently filter only by id, bypassing tenant isolation
2. Add `.eq("company_id", companyId())` to getEdgesForEntity() and template getters (getEntityTemplate, getEdgeTemplate)
3. Add service-role key warning comment at top of module
4. Add `.neq("status", newStatus)` guard to updateEntity when status is being changed, to prevent duplicate entity_history trigger fires
5. Write unit tests for the company_id scoping behavior

**Result:** Success

### Changes Made

**src/lib/supabase.ts:**
- Added WARNING comment at top of module documenting that it uses service role key (secret_key) and must NEVER be imported from client components
- `getEntity()` — added `.eq("company_id", companyId())` (was filtering only by id)
- `updateEntity()` — added `.eq("company_id", companyId())` + `.neq("status", updates.status)` when status is being updated to prevent duplicate trigger fires. Falls back to returning existing entity when PGRST116 (no rows matched because status was already the target value)
- `deleteEntity()` — added `.eq("company_id", companyId())` (was filtering only by id)
- `deleteEdge()` — added `.eq("company_id", companyId())` (was filtering only by id)
- `getEdgesForEntity()` — added `.eq("company_id", cid)` to all three code paths (source, target, both)
- `getEntityTemplate()` — added `.eq("company_id", companyId())`
- `getEdgeTemplate()` — added `.eq("company_id", companyId())`

**src/lib/supabase.test.ts (new):**
- 15 unit tests verifying company_id scoping on all query functions
- Tests verify `.eq("company_id", ...)` is called for: getEntity, updateEntity, deleteEntity, deleteEdge, getEdgesForEntity (source/target/both), getEntityTemplate, getEdgeTemplate, listEntityTemplates, listEdgeTemplates, listAllEdges
- Tests verify `.neq("status", ...)` guard on status updates
- Tests verify no `.neq()` when status is not being updated
- Tests verify PGRST116 fallback returns existing entity

**Test results:** 15/15 new tests pass. 107/108 total tests pass (1 pre-existing failure in embeddings.test.ts unrelated to this change — same failure on main branch).
