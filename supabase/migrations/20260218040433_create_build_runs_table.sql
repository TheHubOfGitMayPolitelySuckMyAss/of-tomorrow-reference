
CREATE TABLE build_runs (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('next', 'all', 'custom')),
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed', 'cancelled')),
  config JSONB DEFAULT '{}',
  output TEXT DEFAULT '',
  tasks_spawned INTEGER DEFAULT 0,
  started_at BIGINT NOT NULL,
  completed_at BIGINT,
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);

CREATE INDEX idx_build_runs_company ON build_runs (company_id);
CREATE INDEX idx_build_runs_status ON build_runs (company_id, status);
CREATE INDEX idx_build_runs_started ON build_runs (company_id, started_at DESC);

ALTER TABLE build_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "build_runs_company_isolation" ON build_runs
  FOR ALL USING (company_id = current_setting('app.company_id', true));
