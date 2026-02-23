
-- ============================================================
-- Migration: migrate_legacy_ids_to_ulids
-- 
-- Replaces all non-ULID entity and edge IDs with proper ULIDs.
-- Updates all FK references (edges.source_id, edges.target_id,
-- entity_history.entity_id) to match.
--
-- Template IDs (tmpl_*, etmpl_*) are NOT changed.
-- The 2 project entities that already have ULIDs are skipped.
-- ============================================================

-- Step 1: Create mapping tables for old_id -> new_ulid
CREATE TABLE _entity_id_map (
  old_id text PRIMARY KEY,
  new_id text NOT NULL UNIQUE
);

CREATE TABLE _edge_id_map (
  old_id text PRIMARY KEY,
  new_id text NOT NULL UNIQUE
);

-- Step 2: Populate entity mapping (skip the 2 existing ULIDs)
INSERT INTO _entity_id_map (old_id, new_id)
SELECT id, _tmp_generate_ulid()
FROM entities
WHERE id !~ '^[0-9][0-9A-Z]{25}$';

-- Step 3: Populate edge mapping (all edges have non-ULID IDs)
INSERT INTO _edge_id_map (old_id, new_id)
SELECT id, _tmp_generate_ulid()
FROM edges;

-- Step 4: Disable the entity_history trigger to prevent
-- spurious history rows during ID updates
ALTER TABLE entities DISABLE TRIGGER trg_entity_history;

-- Step 5: Drop FK constraints that reference entities.id
ALTER TABLE edges DROP CONSTRAINT edges_source_id_fkey;
ALTER TABLE edges DROP CONSTRAINT edges_target_id_fkey;
ALTER TABLE entities DROP CONSTRAINT entities_parent_id_fkey;
ALTER TABLE processes DROP CONSTRAINT processes_parent_entity_id_fkey;
ALTER TABLE stocks_and_flows DROP CONSTRAINT stocks_and_flows_entity_id_fkey;

-- Drop the unique constraint on edges that includes source_id/target_id
ALTER TABLE edges DROP CONSTRAINT edges_template_id_source_id_target_id_key;

-- Step 6: Update FK references first

-- entity_history.entity_id (no FK constraint, but needs correct references)
UPDATE entity_history eh
SET entity_id = m.new_id
FROM _entity_id_map m
WHERE eh.entity_id = m.old_id;

-- edges.source_id
UPDATE edges e
SET source_id = m.new_id
FROM _entity_id_map m
WHERE e.source_id = m.old_id;

-- edges.target_id
UPDATE edges e
SET target_id = m.new_id
FROM _entity_id_map m
WHERE e.target_id = m.old_id;

-- Step 7: Update primary keys

-- edges.id
UPDATE edges e
SET id = m.new_id
FROM _edge_id_map m
WHERE e.id = m.old_id;

-- entities.id (the PK itself)
UPDATE entities e
SET id = m.new_id
FROM _entity_id_map m
WHERE e.id = m.old_id;

-- Step 8: Recreate all FK constraints (serves as built-in validation)
ALTER TABLE edges ADD CONSTRAINT edges_source_id_fkey
  FOREIGN KEY (source_id) REFERENCES entities(id);

ALTER TABLE edges ADD CONSTRAINT edges_target_id_fkey
  FOREIGN KEY (target_id) REFERENCES entities(id);

ALTER TABLE entities ADD CONSTRAINT entities_parent_id_fkey
  FOREIGN KEY (parent_id) REFERENCES entities(id);

ALTER TABLE processes ADD CONSTRAINT processes_parent_entity_id_fkey
  FOREIGN KEY (parent_entity_id) REFERENCES entities(id);

ALTER TABLE stocks_and_flows ADD CONSTRAINT stocks_and_flows_entity_id_fkey
  FOREIGN KEY (entity_id) REFERENCES entities(id);

-- Recreate the unique constraint on edges
ALTER TABLE edges ADD CONSTRAINT edges_template_id_source_id_target_id_key
  UNIQUE (template_id, source_id, target_id);

-- Step 9: Re-enable the entity_history trigger
ALTER TABLE entities ENABLE TRIGGER trg_entity_history;

-- Step 10: Clean up the temp ULID function
-- Keep mapping tables for post-migration verification
DROP FUNCTION _tmp_generate_ulid();
