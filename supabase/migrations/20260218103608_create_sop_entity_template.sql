
INSERT INTO entity_templates (id, company_id, slug, name, description, attribute_schema, lifecycle_states, config, created_at, updated_at)
VALUES (
  'tmpl_sop',
  '01KHPEJBDJSFK1Z6F4X1EBC10Q',
  'sop',
  'Standard Operating Procedure',
  'A codified, repeatable process derived from successful experiments that have achieved sufficient confidence to become standard practice',
  '{
    "type": "object",
    "properties": {
      "description": {"type": "string"},
      "steps": {"type": "array", "items": {"type": "object", "properties": {"order": {"type": "number"}, "title": {"type": "string"}, "instructions": {"type": "string"}}}},
      "source_experiment_id": {"type": "string"},
      "category": {"type": "string"},
      "version": {"type": "number"},
      "confidence_score": {"type": "number"},
      "scale": {"type": "string", "enum": ["portfolio", "business", "execution"]},
      "last_reviewed_at": {"type": "number"},
      "review_frequency_days": {"type": "number"}
    }
  }'::jsonb,
  '[
    {"name": "draft", "is_terminal": false, "is_executing": false},
    {"name": "active", "is_terminal": false, "is_executing": true},
    {"name": "under_review", "is_terminal": false, "is_executing": false},
    {"name": "deprecated", "is_terminal": false, "is_executing": false},
    {"name": "archived", "is_terminal": true, "is_executing": false}
  ]'::jsonb,
  '{}'::jsonb,
  extract(epoch from now()) * 1000,
  extract(epoch from now()) * 1000
);
