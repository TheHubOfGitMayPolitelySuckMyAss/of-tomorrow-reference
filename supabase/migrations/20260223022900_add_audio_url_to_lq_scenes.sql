
DROP VIEW IF EXISTS lq_scenes;
CREATE VIEW lq_scenes AS
SELECT 
  id,
  name,
  short_id,
  status,
  attributes->>'scene_type' AS scene_type,
  (attributes->>'pronunciation_threshold')::integer AS pronunciation_threshold,
  attributes->>'ambient_audio_key' AS ambient_audio_key,
  attributes->>'music_key' AS music_key,
  attributes->>'next_scene_default' AS next_scene_default,
  attributes->>'narrative_prompt' AS narrative_prompt,
  attributes,
  created_at,
  updated_at,
  attributes->>'audio_url' AS audio_url
FROM entities e
WHERE template_id = 'tmpl_lq_scene'
  AND company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q';
