
-- Project-scoped views for Langquest entities
-- Scoped to company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q'
-- security_invoker = true ensures RLS on base tables is enforced

-- lq_players: Player entities
CREATE VIEW lq_players WITH (security_invoker = true) AS
SELECT
  e.id,
  e.name,
  e.short_id,
  e.status,
  e.attributes->>'language_pair' AS language_pair,
  (e.attributes->>'onboarding_complete')::boolean AS onboarding_complete,
  e.attributes->>'current_chapter_id' AS current_chapter_id,
  e.attributes->>'current_scene_id' AS current_scene_id,
  (e.attributes->>'total_score')::integer AS total_score,
  (e.attributes->>'streak_count')::integer AS streak_count,
  e.attributes->'weak_phonemes' AS weak_phonemes,
  (e.attributes->>'headphones_confirmed')::boolean AS headphones_confirmed,
  e.attributes,
  e.created_at,
  e.updated_at
FROM entities e
WHERE e.template_id = 'tmpl_lq_player'
  AND e.company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q';

-- lq_chapters: Chapter entities
CREATE VIEW lq_chapters WITH (security_invoker = true) AS
SELECT
  e.id,
  e.name,
  e.short_id,
  e.status,
  (e.attributes->>'chapter_number')::integer AS chapter_number,
  e.attributes->>'title' AS title,
  e.attributes->>'description' AS description,
  (e.attributes->>'is_free')::boolean AS is_free,
  e.attributes,
  e.created_at,
  e.updated_at
FROM entities e
WHERE e.template_id = 'tmpl_lq_chapter'
  AND e.company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q';

-- lq_scenes: Scene entities
CREATE VIEW lq_scenes WITH (security_invoker = true) AS
SELECT
  e.id,
  e.name,
  e.short_id,
  e.status,
  e.attributes->>'scene_type' AS scene_type,
  (e.attributes->>'pronunciation_threshold')::integer AS pronunciation_threshold,
  e.attributes->>'ambient_audio_key' AS ambient_audio_key,
  e.attributes->>'music_key' AS music_key,
  e.attributes->>'next_scene_default' AS next_scene_default,
  e.attributes->>'narrative_prompt' AS narrative_prompt,
  e.attributes,
  e.created_at,
  e.updated_at
FROM entities e
WHERE e.template_id = 'tmpl_lq_scene'
  AND e.company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q';

-- lq_interactions: Interaction entities
CREATE VIEW lq_interactions WITH (security_invoker = true) AS
SELECT
  e.id,
  e.name,
  e.short_id,
  e.status,
  e.attributes->>'target_phrase' AS target_phrase,
  e.attributes->>'target_language' AS target_language,
  e.attributes->>'intended_meaning' AS intended_meaning,
  (e.attributes->>'difficulty_multiplier')::numeric AS difficulty_multiplier,
  e.attributes->'response_variants' AS response_variants,
  e.attributes,
  e.created_at,
  e.updated_at
FROM entities e
WHERE e.template_id = 'tmpl_lq_interaction'
  AND e.company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q';

-- lq_scores: Pronunciation Score entities
CREATE VIEW lq_scores WITH (security_invoker = true) AS
SELECT
  e.id,
  e.name,
  e.short_id,
  e.status,
  (e.attributes->>'overall_score')::numeric AS overall_score,
  e.attributes->'word_scores' AS word_scores,
  e.attributes->'phoneme_scores' AS phoneme_scores,
  (e.attributes->>'prosody_score')::numeric AS prosody_score,
  (e.attributes->>'fluency_score')::numeric AS fluency_score,
  e.attributes->>'transcript' AS transcript,
  (e.attributes->>'meaning_match')::boolean AS meaning_match,
  (e.attributes->>'confidence')::numeric AS confidence,
  e.attributes->>'tier' AS tier,
  (e.attributes->>'points_earned')::integer AS points_earned,
  e.attributes,
  e.created_at,
  e.updated_at
FROM entities e
WHERE e.template_id = 'tmpl_lq_pronunciation_score'
  AND e.company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q';

-- lq_badges: Badge entities
CREATE VIEW lq_badges WITH (security_invoker = true) AS
SELECT
  e.id,
  e.name,
  e.short_id,
  e.status,
  e.attributes->>'badge_type' AS badge_type,
  e.attributes->'criteria' AS criteria,
  e.attributes->>'icon_key' AS icon_key,
  e.attributes->>'sfx_key' AS sfx_key,
  e.attributes->>'description' AS description,
  e.attributes,
  e.created_at,
  e.updated_at
FROM entities e
WHERE e.template_id = 'tmpl_lq_badge'
  AND e.company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q';

-- lq_characters: NPC Character entities
CREATE VIEW lq_characters WITH (security_invoker = true) AS
SELECT
  e.id,
  e.name,
  e.short_id,
  e.status,
  e.attributes->>'voice_id' AS voice_id,
  e.attributes->>'language' AS language,
  e.attributes->>'character_role' AS character_role,
  e.attributes->>'description' AS description,
  e.attributes,
  e.created_at,
  e.updated_at
FROM entities e
WHERE e.template_id = 'tmpl_lq_npc_character'
  AND e.company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q';
