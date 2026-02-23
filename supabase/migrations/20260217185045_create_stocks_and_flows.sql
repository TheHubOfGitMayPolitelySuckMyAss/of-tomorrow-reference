
-- Stocks and Flows table
-- Periodic observations of entity stock levels and flows
CREATE TABLE stocks_and_flows (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  entity_id TEXT NOT NULL REFERENCES entities(id),
  stock_name TEXT NOT NULL,
  level NUMERIC,
  unit TEXT,
  flows JSONB DEFAULT '[]'::jsonb,
  period_start TIMESTAMPTZ,
  period_end TIMESTAMPTZ,
  source_type TEXT,
  source_ref TEXT,
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);

-- Indexes for time-series queries
CREATE INDEX idx_stocks_entity_stock_time ON stocks_and_flows(entity_id, stock_name, created_at DESC);
CREATE INDEX idx_stocks_company_time ON stocks_and_flows(company_id, created_at DESC);
CREATE INDEX idx_stocks_period ON stocks_and_flows(period_start, period_end);

-- Enable RLS
ALTER TABLE stocks_and_flows ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "stocks_and_flows_select" ON stocks_and_flows FOR SELECT USING (true);
CREATE POLICY "stocks_and_flows_insert" ON stocks_and_flows FOR INSERT WITH CHECK (true);
CREATE POLICY "stocks_and_flows_update" ON stocks_and_flows FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "stocks_and_flows_delete" ON stocks_and_flows FOR DELETE USING (true);
