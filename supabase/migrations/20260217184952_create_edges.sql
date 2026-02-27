
-- Edges table
-- All relationships between entities
CREATE TABLE edges (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  template_id TEXT NOT NULL REFERENCES edge_templates(id),
  source_id TEXT NOT NULL REFERENCES entities(id),
  target_id TEXT NOT NULL REFERENCES entities(id),
  attributes JSONB DEFAULT '{}'::jsonb,
  status TEXT DEFAULT 'active',
  sort_order INTEGER DEFAULT 0,
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  UNIQUE(template_id, source_id, target_id)
);

-- Indexes
CREATE INDEX idx_edges_company_id ON edges(company_id);
CREATE INDEX idx_edges_source_id ON edges(source_id);
CREATE INDEX idx_edges_target_id ON edges(target_id);
CREATE INDEX idx_edges_template_id ON edges(template_id);

-- Enable RLS
ALTER TABLE edges ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "edges_select" ON edges FOR SELECT USING (true);
CREATE POLICY "edges_insert" ON edges FOR INSERT WITH CHECK (true);
CREATE POLICY "edges_update" ON edges FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "edges_delete" ON edges FOR DELETE USING (true);
