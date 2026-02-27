-- T028: Assign real ElevenLabs voice IDs to NPC character entities
-- Replacing placeholder voice_ids with premade ElevenLabs voice profiles
-- All voices compatible with eleven_multilingual_v2 model for English/Spanish support

-- Nurse: Sarah (EXAVITQu4vr4xnSDxMaL) — soft voice, speaks Spanish (es-MX)
UPDATE entities
SET attributes = jsonb_set(attributes, '{voice_id}', '"EXAVITQu4vr4xnSDxMaL"')
WHERE id = '01KHYR5DJVGZY2K9BF5C9PFDFB'
  AND template_id = 'tmpl_lq_npc_character';

-- Helper (Marco): Chris (iP95p4xoKVk53GoZ742B) — casual voice, bilingual coach
UPDATE entities
SET attributes = jsonb_set(attributes, '{voice_id}', '"iP95p4xoKVk53GoZ742B"')
WHERE id = '01KHYR5DJVP06GG51FMSJZ9FJ9'
  AND template_id = 'tmpl_lq_npc_character';

-- Handler: Clyde (2EiwWnXFnvU5JabPnv8n) — war veteran voice, drill instructor
UPDATE entities
SET attributes = jsonb_set(attributes, '{voice_id}', '"2EiwWnXFnvU5JabPnv8n"')
WHERE id = '01KHYR5DJVKFV58S57GQDANJVH'
  AND template_id = 'tmpl_lq_npc_character';
