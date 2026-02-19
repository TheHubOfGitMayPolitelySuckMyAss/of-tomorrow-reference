# T024 — Create Supabase client with entity/edge helpers (src/lib/supabase.ts)

## Attempt 1
**Approach:** Generate types from schema. Create typed Supabase client. Entity CRUD, edge CRUD, template helpers. Auto-scope by company_id.

**What was done:**
1. Generated database.types.ts from Supabase MCP (all 9 tables typed)
2. Created src/lib/supabase.ts with:
   - getSupabaseClient() — cached typed client from config
   - Entity CRUD: createEntity, getEntity, getEntityByShortId, listEntities, updateEntity, deleteEntity
   - Edge CRUD: createEdge, getEdgesForEntity (source/target/both), deleteEdge
   - Template helpers: getEntityTemplate, listEntityTemplates, getEdgeTemplate, listEdgeTemplates
3. All queries auto-scope by company_id from config
4. createEntity/createEdge auto-generate ULID if id not provided
5. updateEntity auto-sets updated_at timestamp
6. Type check passes clean

**Result:** Success
