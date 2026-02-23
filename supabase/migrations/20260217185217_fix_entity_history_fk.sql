
-- Remove FK constraint so history persists as audit log even after entity deletion
ALTER TABLE entity_history DROP CONSTRAINT entity_history_entity_id_fkey;
