# T012 — Create Supabase Storage bucket for large payloads

## Attempt 1
**Approach:** Create 'entity-files' bucket via SQL insert into storage.buckets. Add RLS policies on storage.objects for bucket access. Max 50MB file size.

**What was done:**
1. Applied migration `create_entity_files_bucket` via MCP
2. Created private 'entity-files' bucket with 50MB file size limit (52428800 bytes)
3. Path convention: entity-files/{company_id}/{entity_id}/{filename}
4. RLS policies on storage.objects for SELECT, INSERT, UPDATE, DELETE scoped to bucket_id = 'entity-files'

**Result:** Success
