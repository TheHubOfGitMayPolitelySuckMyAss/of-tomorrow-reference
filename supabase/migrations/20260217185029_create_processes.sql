
-- Processes table
-- Running instances of process templates
CREATE TABLE processes (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  template_id TEXT NOT NULL REFERENCES process_templates(id),
  template_version INTEGER NOT NULL DEFAULT 1,
  name TEXT NOT NULL,
  current_step_id TEXT,
  step_state JSONB DEFAULT '{}'::jsonb,
  status TEXT DEFAULT 'pending',
  completion_pct NUMERIC DEFAULT 0,
  handoff_notes TEXT,
  hypothesis TEXT,
  prediction JSONB,
  result JSONB,
  delta JSONB,
  decision TEXT,
  parent_entity_id TEXT REFERENCES entities(id),
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  started_at BIGINT,
  completed_at BIGINT
);

-- Indexes
CREATE INDEX idx_processes_company_id ON processes(company_id);
CREATE INDEX idx_processes_template_id ON processes(template_id);
CREATE INDEX idx_processes_status ON processes(status);
CREATE INDEX idx_processes_parent_entity_id ON processes(parent_entity_id);

-- Enable RLS
ALTER TABLE processes ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "processes_select" ON processes FOR SELECT USING (true);
CREATE POLICY "processes_insert" ON processes FOR INSERT WITH CHECK (true);
CREATE POLICY "processes_update" ON processes FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "processes_delete" ON processes FOR DELETE USING (true);
