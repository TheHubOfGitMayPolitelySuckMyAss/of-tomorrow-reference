-- T022: Add narrator_voice_id to the player entity template schema
-- This field stores the selected narrator voice ID from voice selection (T022)
-- Used by NarratorController (T016) for inner voice TTS
UPDATE entity_templates
SET attribute_schema = jsonb_set(
  attribute_schema,
  '{properties,narrator_voice_id}',
  '{"type": "string", "description": "Selected ElevenLabs narrator voice ID from T022 voice selection"}'::jsonb
),
updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = 'tmpl_lq_player';
