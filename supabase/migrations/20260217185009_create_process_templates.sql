
-- Process Templates table
-- Reusable workflow blueprints with steps and routing logic
CREATE TABLE process_templates (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  purpose TEXT,
  steps JSONB DEFAULT '[]'::jsonb,
  feedback_loops JSONB DEFAULT '[]'::jsonb,
  required_certifications JSONB DEFAULT '[]'::jsonb,
  default_guardrails JSONB DEFAULT '{}'::jsonb,
  is_sop BOOLEAN DEFAULT false,
  sop_confidence NUMERIC DEFAULT 0,
  version INTEGER DEFAULT 1,
  parent_id TEXT REFERENCES process_templates(id),
  performance JSONB DEFAULT '{}'::jsonb,
  config JSONB DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  UNIQUE(company_id, slug, version)
);

-- Indexes
CREATE INDEX idx_process_templates_company_id ON process_templates(company_id);

-- Enable RLS
ALTER TABLE process_templates ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "process_templates_select" ON process_templates FOR SELECT USING (true);
CREATE POLICY "process_templates_insert" ON process_templates FOR INSERT WITH CHECK (true);
CREATE POLICY "process_templates_update" ON process_templates FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "process_templates_delete" ON process_templates FOR DELETE USING (true);
