-- T023: Add love_interest_id to player template attribute_schema (fix slug)
-- Allows storing the player's love interest selection for quick lookup
-- in flashback and voicemail scenes.

UPDATE entity_templates
SET attribute_schema = jsonb_set(
  attribute_schema,
  '{properties,love_interest_id}',
  '{"type": "string", "description": "Selected love interest character ID from dream sequence choice"}'::jsonb
)
WHERE slug = 'lq_player';
