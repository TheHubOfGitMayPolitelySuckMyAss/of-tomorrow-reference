
-- T033: Normalize scene IDs to kebab-case and align audio keys with markdown
-- Refs: D029 (kebab-case scene IDs), D030 (markdown is source of truth for content)

-- ============================================================
-- Part 1: Update short_ids from snake_case to kebab-case
-- ============================================================

UPDATE entities SET short_id = 'wake-up', name = 'wake-up', updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTBSVDJYAPHAS6XJFFE' AND short_id = 'wake_up';

UPDATE entities SET short_id = 'meet-nurse', name = 'meet-nurse', updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTD9P8Z6N55FGESV8GR' AND short_id = 'meet_nurse';

UPDATE entities SET short_id = 'helper-arrives', name = 'helper-arrives', updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTFN5ST2317YTT8SYH2' AND short_id = 'helper_arrives';

UPDATE entities SET short_id = 'first-practice', name = 'first-practice', updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTHR252B4C6CE9Y0QPE' AND short_id = 'first_practice';

UPDATE entities SET short_id = 'nurse-interaction', name = 'nurse-interaction', updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTN14W0BMD34Y1ZEC3S' AND short_id = 'nurse_interaction';

-- hallway is already single-word, no change needed for short_id/name

UPDATE entities SET short_id = 'dream-sequence-1', name = 'dream-sequence-1', updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTTJ4X78MTDQDSFVB6E' AND short_id = 'dream_sequence_1';

-- ============================================================
-- Part 2: Update next_scene_default attribute values to kebab-case
-- ============================================================

-- wake-up: meet_nurse -> meet-nurse
UPDATE entities SET attributes = jsonb_set(attributes, '{next_scene_default}', '"meet-nurse"'),
  updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTBSVDJYAPHAS6XJFFE' AND attributes->>'next_scene_default' = 'meet_nurse';

-- meet-nurse: helper_arrives -> helper-arrives
UPDATE entities SET attributes = jsonb_set(attributes, '{next_scene_default}', '"helper-arrives"'),
  updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTD9P8Z6N55FGESV8GR' AND attributes->>'next_scene_default' = 'helper_arrives';

-- helper-arrives: first_practice -> first-practice
UPDATE entities SET attributes = jsonb_set(attributes, '{next_scene_default}', '"first-practice"'),
  updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTFN5ST2317YTT8SYH2' AND attributes->>'next_scene_default' = 'first_practice';

-- first-practice: nurse_interaction -> nurse-interaction
UPDATE entities SET attributes = jsonb_set(attributes, '{next_scene_default}', '"nurse-interaction"'),
  updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTHR252B4C6CE9Y0QPE' AND attributes->>'next_scene_default' = 'nurse_interaction';

-- nurse-interaction: hallway -> hallway (no change needed, single word)

-- hallway: dream_sequence_1 -> dream-sequence-1
UPDATE entities SET attributes = jsonb_set(attributes, '{next_scene_default}', '"dream-sequence-1"'),
  updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTQCWGWXFJKTNYTH5A6' AND attributes->>'next_scene_default' = 'dream_sequence_1';

-- dream-sequence-1: null -> null (no change needed)

-- ============================================================
-- Part 3: Align audio keys with authored markdown files (D030)
-- Only for scenes with existing markdown: wake-up, meet-nurse, dream-sequence-1
-- ============================================================

-- wake-up: ambient hospital_room_quiet -> hospital_room, music mystery_awakening -> calm_mysterious
UPDATE entities SET attributes = jsonb_set(
    jsonb_set(attributes, '{ambient_audio_key}', '"hospital_room"'),
    '{music_key}', '"calm_mysterious"'
  ),
  updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTBSVDJYAPHAS6XJFFE';

-- meet-nurse: ambient hospital_room_beeps -> hospital_room, music gentle_tension -> calm_neutral
UPDATE entities SET attributes = jsonb_set(
    jsonb_set(attributes, '{ambient_audio_key}', '"hospital_room"'),
    '{music_key}', '"calm_neutral"'
  ),
  updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTD9P8Z6N55FGESV8GR';

-- dream-sequence-1: ambient dream_ambient -> dream_reverb, music dream_theme -> dream_ethereal
UPDATE entities SET attributes = jsonb_set(
    jsonb_set(attributes, '{ambient_audio_key}', '"dream_reverb"'),
    '{music_key}', '"dream_ethereal"'
  ),
  updated_at = (EXTRACT(epoch FROM now()) * 1000)::bigint
WHERE id = '01KHYHBCTTJ4X78MTDQDSFVB6E';
