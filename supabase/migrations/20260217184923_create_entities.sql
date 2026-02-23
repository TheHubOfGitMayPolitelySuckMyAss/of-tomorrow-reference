
-- Entities table
-- Universal entity storage — all types differentiated by template_id
CREATE TABLE entities (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  template_id TEXT NOT NULL REFERENCES entity_templates(id),
  name TEXT NOT NULL,
  short_id TEXT UNIQUE,
  status TEXT DEFAULT 'draft',
  attributes JSONB DEFAULT '{}'::jsonb,
  input_data JSONB DEFAULT '{}'::jsonb,
  output_data JSONB DEFAULT '{}'::jsonb,
  hypothesis TEXT,
  prediction JSONB,
  result JSONB,
  delta JSONB,
  decision TEXT,
  adjusted_variable TEXT,
  guardrail_metrics JSONB,
  assignee_type TEXT,
  assignee_id TEXT,
  version INTEGER DEFAULT 1,
  parent_id TEXT REFERENCES entities(id),
  stock_observations JSONB,
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  created_by TEXT
);

-- Indexes
CREATE INDEX idx_entities_company_id ON entities(company_id);
CREATE INDEX idx_entities_template_id ON entities(template_id);
CREATE INDEX idx_entities_status ON entities(status);
CREATE INDEX idx_entities_short_id ON entities(short_id);
CREATE INDEX idx_entities_parent_id ON entities(parent_id);
CREATE INDEX idx_entities_attributes ON entities USING GIN(attributes);

-- Enable RLS
ALTER TABLE entities ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "entities_select" ON entities FOR SELECT USING (true);
CREATE POLICY "entities_insert" ON entities FOR INSERT WITH CHECK (true);
CREATE POLICY "entities_update" ON entities FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "entities_delete" ON entities FOR DELETE USING (true);
