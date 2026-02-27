
-- Entity History table
-- Captures status changes and attribute diffs automatically via trigger
CREATE TABLE entity_history (
  id TEXT PRIMARY KEY,
  entity_id TEXT NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
  company_id TEXT NOT NULL,
  old_status TEXT,
  new_status TEXT,
  attribute_diff JSONB,
  changed_by TEXT,
  changed_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_entity_history_entity_time ON entity_history(entity_id, changed_at DESC);
CREATE INDEX idx_entity_history_company_id ON entity_history(company_id);

-- Enable RLS
ALTER TABLE entity_history ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "entity_history_select" ON entity_history FOR SELECT USING (true);
CREATE POLICY "entity_history_insert" ON entity_history FOR INSERT WITH CHECK (true);

-- Trigger function: capture status/attribute changes, skip timestamp-only updates
CREATE OR REPLACE FUNCTION fn_entity_history_trigger()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO entity_history (id, entity_id, company_id, old_status, new_status, attribute_diff, changed_by)
    VALUES (
      gen_random_uuid()::text,
      OLD.id,
      OLD.company_id,
      OLD.status,
      'deleted',
      jsonb_build_object('old_attributes', OLD.attributes),
      OLD.created_by
    );
    RETURN OLD;
  END IF;

  -- Skip if only timestamps changed
  IF OLD.status IS NOT DISTINCT FROM NEW.status
     AND OLD.attributes IS NOT DISTINCT FROM NEW.attributes
  THEN
    RETURN NEW;
  END IF;

  INSERT INTO entity_history (id, entity_id, company_id, old_status, new_status, attribute_diff, changed_by)
  VALUES (
    gen_random_uuid()::text,
    NEW.id,
    NEW.company_id,
    OLD.status,
    NEW.status,
    CASE
      WHEN OLD.attributes IS DISTINCT FROM NEW.attributes
      THEN jsonb_build_object('old', OLD.attributes, 'new', NEW.attributes)
      ELSE NULL
    END,
    NEW.created_by
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Attach trigger to entities table
CREATE TRIGGER trg_entity_history
  AFTER UPDATE OR DELETE ON entities
  FOR EACH ROW
  EXECUTE FUNCTION fn_entity_history_trigger();
