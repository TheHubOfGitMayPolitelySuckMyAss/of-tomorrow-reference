-- Create 4 missing project-scoped views
-- Following the same pattern as T003: security_invoker=true, typed attribute extraction
-- Scoped to company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q'

-- 1. lq_voice_preferences (tmpl_lq_voice_preference)
-- Attributes: voice_id (string), voice_name (string), language (string)
CREATE OR REPLACE VIEW lq_voice_preferences
WITH (security_invoker = true)
AS
SELECT
  id,
  name,
  short_id,
  status,
  attributes ->> 'voice_id' AS voice_id,
  attributes ->> 'voice_name' AS voice_name,
  attributes ->> 'language' AS language,
  attributes,
  created_at,
  updated_at
FROM entities e
WHERE template_id = 'tmpl_lq_voice_preference'
  AND company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q';

-- 2. lq_dream_sequences (tmpl_lq_dream_sequence)
-- Attributes: target_phonemes (array), practice_type (enum string), difficulty_level (number), source_scene_id (string)
CREATE OR REPLACE VIEW lq_dream_sequences
WITH (security_invoker = true)
AS
SELECT
  id,
  name,
  short_id,
  status,
  attributes -> 'target_phonemes' AS target_phonemes,
  attributes ->> 'practice_type' AS practice_type,
  (attributes ->> 'difficulty_level')::numeric AS difficulty_level,
  attributes ->> 'source_scene_id' AS source_scene_id,
  attributes,
  created_at,
  updated_at
FROM entities e
WHERE template_id = 'tmpl_lq_dream_sequence'
  AND company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q';

-- 3. lq_narrator_lines (tmpl_lq_narrator_line)
-- Attributes: text_content (string), language (string), audio_url (string), line_type (enum string), timing_cue (enum string)
CREATE OR REPLACE VIEW lq_narrator_lines
WITH (security_invoker = true)
AS
SELECT
  id,
  name,
  short_id,
  status,
  attributes ->> 'text_content' AS text_content,
  attributes ->> 'language' AS language,
  attributes ->> 'audio_url' AS audio_url,
  attributes ->> 'line_type' AS line_type,
  attributes ->> 'timing_cue' AS timing_cue,
  attributes,
  created_at,
  updated_at
FROM entities e
WHERE template_id = 'tmpl_lq_narrator_line'
  AND company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q';

-- 4. lq_story_choices (tmpl_lq_story_choice)
-- Attributes: choice_type (enum string), choice_value (string), scene_id (string)
CREATE OR REPLACE VIEW lq_story_choices
WITH (security_invoker = true)
AS
SELECT
  id,
  name,
  short_id,
  status,
  attributes ->> 'choice_type' AS choice_type,
  attributes ->> 'choice_value' AS choice_value,
  attributes ->> 'scene_id' AS scene_id,
  attributes,
  created_at,
  updated_at
FROM entities e
WHERE template_id = 'tmpl_lq_story_choice'
  AND company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q';
