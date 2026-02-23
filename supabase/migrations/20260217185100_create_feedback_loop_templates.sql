
-- Feedback Loop Templates table
-- Defines observation/evaluation/action loops for system feedback
CREATE TABLE feedback_loop_templates (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  loop_type TEXT,
  observation JSONB DEFAULT '{}'::jsonb,
  evaluation_criteria TEXT,
  available_actions JSONB DEFAULT '[]'::jsonb,
  data_to_include JSONB DEFAULT '[]'::jsonb,
  min_confidence NUMERIC DEFAULT 0.7,
  is_active BOOLEAN DEFAULT true,
  version INTEGER DEFAULT 1,
  parent_id TEXT REFERENCES feedback_loop_templates(id),
  config JSONB DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  UNIQUE(company_id, slug, version)
);

-- Indexes
CREATE INDEX idx_feedback_loop_templates_company_id ON feedback_loop_templates(company_id);

-- Enable RLS
ALTER TABLE feedback_loop_templates ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "feedback_loop_templates_select" ON feedback_loop_templates FOR SELECT USING (true);
CREATE POLICY "feedback_loop_templates_insert" ON feedback_loop_templates FOR INSERT WITH CHECK (true);
CREATE POLICY "feedback_loop_templates_update" ON feedback_loop_templates FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "feedback_loop_templates_delete" ON feedback_loop_templates FOR DELETE USING (true);
