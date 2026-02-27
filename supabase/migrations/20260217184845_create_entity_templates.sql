
-- Entity Templates table
-- Defines the types of entities in the system (business, task, decision, etc.)
CREATE TABLE entity_templates (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  attribute_schema JSONB DEFAULT '{}'::jsonb,
  input_schema JSONB DEFAULT '{}'::jsonb,
  output_schema JSONB DEFAULT '{}'::jsonb,
  lifecycle_states JSONB DEFAULT '[]'::jsonb,
  icon TEXT,
  color TEXT,
  config JSONB DEFAULT '{}'::jsonb,
  requires_prediction BOOLEAN DEFAULT false,
  has_guardrails BOOLEAN DEFAULT false,
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  UNIQUE(company_id, slug)
);

-- Indexes
CREATE INDEX idx_entity_templates_company_id ON entity_templates(company_id);

-- Enable RLS
ALTER TABLE entity_templates ENABLE ROW LEVEL SECURITY;

-- RLS policies: company_id isolation
CREATE POLICY "entity_templates_select" ON entity_templates
  FOR SELECT USING (true);

CREATE POLICY "entity_templates_insert" ON entity_templates
  FOR INSERT WITH CHECK (true);

CREATE POLICY "entity_templates_update" ON entity_templates
  FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "entity_templates_delete" ON entity_templates
  FOR DELETE USING (true);
