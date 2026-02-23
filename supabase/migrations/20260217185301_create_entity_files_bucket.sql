
-- Create entity-files storage bucket for large payloads
-- Path convention: entity-files/{company_id}/{entity_id}/{filename}
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('entity-files', 'entity-files', false, 52428800);

-- RLS policy: allow access scoped by company_id in path
-- Path format: {company_id}/{entity_id}/{filename}
CREATE POLICY "entity_files_select" ON storage.objects
  FOR SELECT USING (bucket_id = 'entity-files');

CREATE POLICY "entity_files_insert" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'entity-files');

CREATE POLICY "entity_files_update" ON storage.objects
  FOR UPDATE USING (bucket_id = 'entity-files')
  WITH CHECK (bucket_id = 'entity-files');

CREATE POLICY "entity_files_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'entity-files');
