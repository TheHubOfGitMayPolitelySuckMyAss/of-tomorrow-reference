
-- Edge Templates table
-- Defines relationship types between entities
CREATE TABLE edge_templates (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  source_template_ids JSONB DEFAULT '[]'::jsonb,
  target_template_ids JSONB DEFAULT '[]'::jsonb,
  attribute_schema JSONB DEFAULT '{}'::jsonb,
  edge_behavior TEXT,
  trigger_config JSONB,
  max_outgoing INTEGER,
  max_incoming INTEGER,
  config JSONB DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  UNIQUE(company_id, slug)
);

-- Indexes
CREATE INDEX idx_edge_templates_company_id ON edge_templates(company_id);

-- Enable RLS
ALTER TABLE edge_templates ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "edge_templates_select" ON edge_templates FOR SELECT USING (true);
CREATE POLICY "edge_templates_insert" ON edge_templates FOR INSERT WITH CHECK (true);
CREATE POLICY "edge_templates_update" ON edge_templates FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "edge_templates_delete" ON edge_templates FOR DELETE USING (true);
