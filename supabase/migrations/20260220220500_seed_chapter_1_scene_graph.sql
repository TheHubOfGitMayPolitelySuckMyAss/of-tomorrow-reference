
-- Seed Chapter 1 scene graph: 1 chapter entity, 7 scene entities, 6 scene_sequence edges
-- Uses a temporary function to generate Crockford base32 ULIDs

-- Temporary ULID generator
CREATE OR REPLACE FUNCTION _tmp_generate_ulid() RETURNS text AS $$
DECLARE
  ts bigint;
  ts_chars text := '';
  rand_chars text := '';
  encoding text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  i int;
  rand_bytes bytea;
BEGIN
  ts := (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint;
  -- Encode 48-bit timestamp as 10 Crockford base32 chars
  FOR i IN REVERSE 9..0 LOOP
    ts_chars := ts_chars || substr(encoding, (ts % 32)::int + 1, 1);
    ts := ts / 32;
  END LOOP;
  ts_chars := reverse(ts_chars);
  -- Encode 80 bits of randomness as 16 Crockford base32 chars
  rand_bytes := gen_random_bytes(10);
  FOR i IN 0..9 LOOP
    rand_chars := rand_chars || substr(encoding, (get_byte(rand_bytes, i) % 32) + 1, 1);
  END LOOP;
  -- Pad to 16 chars with additional random
  rand_bytes := gen_random_bytes(6);
  FOR i IN 0..5 LOOP
    rand_chars := rand_chars || substr(encoding, (get_byte(rand_bytes, i) % 32) + 1, 1);
  END LOOP;
  RETURN ts_chars || substr(rand_chars, 1, 16);
END;
$$ LANGUAGE plpgsql VOLATILE;

DO $$
DECLARE
  company text := '01KHPEJBDJSFK1Z6F4X1EBC10Q';
  now_ms bigint := (EXTRACT(EPOCH FROM now()) * 1000)::bigint;
  ch1_id text;
  s_wake_up text;
  s_meet_nurse text;
  s_helper_arrives text;
  s_first_practice text;
  s_nurse_interaction text;
  s_hallway text;
  s_dream_sequence_1 text;
BEGIN
  -- Generate ULIDs for all entities
  ch1_id := _tmp_generate_ulid();
  PERFORM pg_sleep(0.001);
  s_wake_up := _tmp_generate_ulid();
  PERFORM pg_sleep(0.001);
  s_meet_nurse := _tmp_generate_ulid();
  PERFORM pg_sleep(0.001);
  s_helper_arrives := _tmp_generate_ulid();
  PERFORM pg_sleep(0.001);
  s_first_practice := _tmp_generate_ulid();
  PERFORM pg_sleep(0.001);
  s_nurse_interaction := _tmp_generate_ulid();
  PERFORM pg_sleep(0.001);
  s_hallway := _tmp_generate_ulid();
  PERFORM pg_sleep(0.001);
  s_dream_sequence_1 := _tmp_generate_ulid();

  -- Insert Chapter 1 entity
  INSERT INTO entities (id, company_id, template_id, name, status, attributes, created_at, updated_at)
  VALUES (
    ch1_id,
    company,
    'tmpl_lq_chapter',
    'Chapter 1: The Hospital',
    'published',
    jsonb_build_object(
      'chapter_number', 1,
      'title', 'The Hospital',
      'description', 'You wake in a foreign hospital with no memory of how you got here. The staff speaks only Spanish. You must use basic phrases to communicate, piece together what happened, and begin to recover your identity.',
      'is_free', true
    ),
    now_ms,
    now_ms
  );

  -- Insert Scene: wake_up
  INSERT INTO entities (id, company_id, template_id, name, short_id, status, parent_id, attributes, created_at, updated_at)
  VALUES (
    s_wake_up, company, 'tmpl_lq_scene', 'wake_up', 'wake_up', 'published', ch1_id,
    jsonb_build_object(
      'scene_type', 'waking',
      'pronunciation_threshold', 40,
      'ambient_audio_key', 'hospital_room_quiet',
      'music_key', 'mystery_awakening',
      'next_scene_default', 'meet_nurse',
      'narrative_prompt', 'You open your eyes. Fluorescent lights blur overhead. The beep of a heart monitor. The smell of antiseptic. You are lying in a hospital bed, but you have no idea how you got here. Nothing feels familiar — not the room, not the language on the signs, not even your own name.'
    ),
    now_ms, now_ms
  );

  -- Insert Scene: meet_nurse
  INSERT INTO entities (id, company_id, template_id, name, short_id, status, parent_id, attributes, created_at, updated_at)
  VALUES (
    s_meet_nurse, company, 'tmpl_lq_scene', 'meet_nurse', 'meet_nurse', 'published', ch1_id,
    jsonb_build_object(
      'scene_type', 'waking',
      'pronunciation_threshold', 45,
      'ambient_audio_key', 'hospital_room_beeps',
      'music_key', 'gentle_tension',
      'next_scene_default', 'helper_arrives',
      'narrative_prompt', 'A nurse enters the room and speaks to you in Spanish. She seems kind but concerned. She is asking you something — maybe how you feel, maybe your name. You need to try to respond, even if the words feel foreign in your mouth.'
    ),
    now_ms, now_ms
  );

  -- Insert Scene: helper_arrives
  INSERT INTO entities (id, company_id, template_id, name, short_id, status, parent_id, attributes, created_at, updated_at)
  VALUES (
    s_helper_arrives, company, 'tmpl_lq_scene', 'helper_arrives', 'helper_arrives', 'published', ch1_id,
    jsonb_build_object(
      'scene_type', 'waking',
      'pronunciation_threshold', 50,
      'ambient_audio_key', 'hospital_room_voices',
      'music_key', 'hope_theme',
      'next_scene_default', 'first_practice',
      'narrative_prompt', 'The door opens again. Someone new enters — they speak both English and Spanish. They seem to know you, or at least know about you. They offer to help you communicate with the hospital staff. Relief washes over you.'
    ),
    now_ms, now_ms
  );

  -- Insert Scene: first_practice
  INSERT INTO entities (id, company_id, template_id, name, short_id, status, parent_id, attributes, created_at, updated_at)
  VALUES (
    s_first_practice, company, 'tmpl_lq_scene', 'first_practice', 'first_practice', 'published', ch1_id,
    jsonb_build_object(
      'scene_type', 'waking',
      'pronunciation_threshold', 45,
      'ambient_audio_key', 'hospital_room_calm',
      'music_key', 'learning_theme',
      'next_scene_default', 'nurse_interaction',
      'narrative_prompt', 'Your helper coaches you through some basic Spanish phrases. Greetings, simple questions, how to say you do not understand. They are patient, encouraging. Each phrase feels a little more natural than the last. You are going to need these when the nurse comes back.'
    ),
    now_ms, now_ms
  );

  -- Insert Scene: nurse_interaction
  INSERT INTO entities (id, company_id, template_id, name, short_id, status, parent_id, attributes, created_at, updated_at)
  VALUES (
    s_nurse_interaction, company, 'tmpl_lq_scene', 'nurse_interaction', 'nurse_interaction', 'published', ch1_id,
    jsonb_build_object(
      'scene_type', 'waking',
      'pronunciation_threshold', 55,
      'ambient_audio_key', 'hospital_room_beeps',
      'music_key', 'gentle_tension',
      'next_scene_default', 'hallway',
      'narrative_prompt', 'The nurse returns. Your helper steps back — this time, you need to communicate on your own. She asks you a few questions in Spanish. Take a breath. You practiced this. Try to respond as clearly as you can.'
    ),
    now_ms, now_ms
  );

  -- Insert Scene: hallway
  INSERT INTO entities (id, company_id, template_id, name, short_id, status, parent_id, attributes, created_at, updated_at)
  VALUES (
    s_hallway, company, 'tmpl_lq_scene', 'hallway', 'hallway', 'published', ch1_id,
    jsonb_build_object(
      'scene_type', 'waking',
      'pronunciation_threshold', 50,
      'ambient_audio_key', 'hospital_hallway',
      'music_key', 'exploration_theme',
      'next_scene_default', 'dream_sequence_1',
      'narrative_prompt', 'You leave the room and step into the hospital corridor. Other patients, visitors, signs in Spanish. A vending machine, a waiting area, a window looking out at an unfamiliar city. You overhear conversations. Maybe you can piece together more about where you are.'
    ),
    now_ms, now_ms
  );

  -- Insert Scene: dream_sequence_1
  INSERT INTO entities (id, company_id, template_id, name, short_id, status, parent_id, attributes, created_at, updated_at)
  VALUES (
    s_dream_sequence_1, company, 'tmpl_lq_scene', 'dream_sequence_1', 'dream_sequence_1', 'published', ch1_id,
    jsonb_build_object(
      'scene_type', 'dream',
      'pronunciation_threshold', 35,
      'ambient_audio_key', 'dream_ambient',
      'music_key', 'dream_theme',
      'next_scene_default', NULL,
      'narrative_prompt', 'Exhaustion takes you. The hospital dissolves into something softer — a dreamscape. Here, there are no consequences. Words float in the air, waiting to be spoken. You can practice freely, replay phrases, explore sounds. A familiar voice echoes from somewhere you cannot quite place.'
    ),
    now_ms, now_ms
  );

  -- Insert scene_sequence edges (Scene → Scene)
  -- wake_up → meet_nurse
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, sort_order, status, attributes, created_at, updated_at)
  VALUES (
    _tmp_generate_ulid(), company, 'etmpl_lq_scene_sequence',
    s_wake_up, s_meet_nurse, 1, 'active',
    '{"condition": "default", "is_default": true}'::jsonb,
    now_ms, now_ms
  );

  -- meet_nurse → helper_arrives
  PERFORM pg_sleep(0.001);
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, sort_order, status, attributes, created_at, updated_at)
  VALUES (
    _tmp_generate_ulid(), company, 'etmpl_lq_scene_sequence',
    s_meet_nurse, s_helper_arrives, 2, 'active',
    '{"condition": "default", "is_default": true}'::jsonb,
    now_ms, now_ms
  );

  -- helper_arrives → first_practice
  PERFORM pg_sleep(0.001);
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, sort_order, status, attributes, created_at, updated_at)
  VALUES (
    _tmp_generate_ulid(), company, 'etmpl_lq_scene_sequence',
    s_helper_arrives, s_first_practice, 3, 'active',
    '{"condition": "default", "is_default": true}'::jsonb,
    now_ms, now_ms
  );

  -- first_practice → nurse_interaction
  PERFORM pg_sleep(0.001);
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, sort_order, status, attributes, created_at, updated_at)
  VALUES (
    _tmp_generate_ulid(), company, 'etmpl_lq_scene_sequence',
    s_first_practice, s_nurse_interaction, 4, 'active',
    '{"condition": "default", "is_default": true}'::jsonb,
    now_ms, now_ms
  );

  -- nurse_interaction → hallway
  PERFORM pg_sleep(0.001);
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, sort_order, status, attributes, created_at, updated_at)
  VALUES (
    _tmp_generate_ulid(), company, 'etmpl_lq_scene_sequence',
    s_nurse_interaction, s_hallway, 5, 'active',
    '{"condition": "default", "is_default": true}'::jsonb,
    now_ms, now_ms
  );

  -- hallway → dream_sequence_1
  PERFORM pg_sleep(0.001);
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, sort_order, status, attributes, created_at, updated_at)
  VALUES (
    _tmp_generate_ulid(), company, 'etmpl_lq_scene_sequence',
    s_hallway, s_dream_sequence_1, 6, 'active',
    '{"condition": "default", "is_default": true}'::jsonb,
    now_ms, now_ms
  );
END $$;

-- Clean up temporary function
DROP FUNCTION _tmp_generate_ulid();
