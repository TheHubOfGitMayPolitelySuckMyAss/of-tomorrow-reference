
INSERT INTO edge_templates (id, company_id, slug, name, description, source_template_ids, target_template_ids, attribute_schema, config, created_at, updated_at)
VALUES (
  'etmpl_derived_from',
  '01KHPEJBDJSFK1Z6F4X1EBC10Q',
  'derived_from',
  'Derived From',
  'SOP was derived from a successful experiment',
  '["tmpl_sop"]'::jsonb,
  '["tmpl_experiment"]'::jsonb,
  '{"type": "object", "properties": {}}'::jsonb,
  '{}'::jsonb,
  extract(epoch from now()) * 1000,
  extract(epoch from now()) * 1000
);
