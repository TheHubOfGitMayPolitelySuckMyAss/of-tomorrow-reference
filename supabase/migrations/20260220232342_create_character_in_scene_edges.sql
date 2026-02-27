-- Create character_in_scene edges linking NPC characters to their scenes
-- Edge template: etmpl_lq_character_in_scene (NPCCharacter -> Scene)
-- 
-- Character IDs:
--   nurse:   01KHYNT307NRSBAXAZF1
--   helper:  01KHYNT308HLPZGZZ8G3
--   handler: 01KHYNT309HDLDFSMCKJ
--
-- Scene IDs:
--   meet-nurse:        01KHYHBCTD9P8Z6N55FGESV8GR
--   helper-arrives:    01KHYHBCTFN5ST2317YTT8SYH2
--   first-practice:    01KHYHBCTHR252B4C6CE9Y0QPE
--   nurse-interaction: 01KHYHBCTN14W0BMD34Y1ZEC3S
--   hallway:           01KHYHBCTQCWGWXFJKTNYTH5A6
--   dream-sequence-1:  01KHYHBCTTJ4X78MTDQDSFVB6E

DO $$
DECLARE
  ts_ms bigint := (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint;
  crockford text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  now_epoch bigint := EXTRACT(EPOCH FROM clock_timestamp())::bigint;
  
  -- Character IDs
  nurse_id text := '01KHYNT307NRSBAXAZF1';
  helper_id text := '01KHYNT308HLPZGZZ8G3';
  handler_id text := '01KHYNT309HDLDFSMCKJ';
  
  -- Scene IDs
  meet_nurse_id text := '01KHYHBCTD9P8Z6N55FGESV8GR';
  helper_arrives_id text := '01KHYHBCTFN5ST2317YTT8SYH2';
  first_practice_id text := '01KHYHBCTHR252B4C6CE9Y0QPE';
  nurse_interaction_id text := '01KHYHBCTN14W0BMD34Y1ZEC3S';
  hallway_id text := '01KHYHBCTQCWGWXFJKTNYTH5A6';
  dream_seq_id text := '01KHYHBCTTJ4X78MTDQDSFVB6E';
  
  -- ULID generation helpers
  ts_chars text;
  rand_bytes bytea;
  rand_chars text;
  edge_id text;
  ts_tmp bigint;
  byte_val int;
  i int;
BEGIN
  -- Helper function via loop for 9 edges
  -- We'll increment ts_ms for each edge to ensure unique ULIDs

  -- === NURSE edges (5 scenes) ===

  -- 1. Nurse -> meet-nurse (primary caretaker)
  ts_tmp := ts_ms;
  ts_chars := '';
  FOR i IN REVERSE 9..0 LOOP
    ts_chars := substring(crockford from ((ts_tmp % 32)::int + 1) for 1) || ts_chars;
    ts_tmp := ts_tmp / 32;
  END LOOP;
  rand_bytes := gen_random_bytes(10);
  rand_chars := '';
  FOR i IN 0..9 LOOP
    byte_val := get_byte(rand_bytes, i) % 32;
    rand_chars := rand_chars || substring(crockford from (byte_val + 1) for 1);
  END LOOP;
  edge_id := ts_chars || rand_chars;
  
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, status, attributes, sort_order, created_at, updated_at)
  VALUES (edge_id, '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'etmpl_lq_character_in_scene', nurse_id, meet_nurse_id, 'active', '{"role_in_scene": "primary caretaker"}'::jsonb, 1, now_epoch, now_epoch);

  -- 2. Nurse -> helper-arrives (present when helper enters)
  ts_ms := ts_ms + 1;
  ts_tmp := ts_ms;
  ts_chars := '';
  FOR i IN REVERSE 9..0 LOOP
    ts_chars := substring(crockford from ((ts_tmp % 32)::int + 1) for 1) || ts_chars;
    ts_tmp := ts_tmp / 32;
  END LOOP;
  rand_bytes := gen_random_bytes(10);
  rand_chars := '';
  FOR i IN 0..9 LOOP
    byte_val := get_byte(rand_bytes, i) % 32;
    rand_chars := rand_chars || substring(crockford from (byte_val + 1) for 1);
  END LOOP;
  edge_id := ts_chars || rand_chars;
  
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, status, attributes, sort_order, created_at, updated_at)
  VALUES (edge_id, '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'etmpl_lq_character_in_scene', nurse_id, helper_arrives_id, 'active', '{"role_in_scene": "background presence"}'::jsonb, 1, now_epoch, now_epoch);

  -- 3. Nurse -> first-practice (observing practice)
  ts_ms := ts_ms + 1;
  ts_tmp := ts_ms;
  ts_chars := '';
  FOR i IN REVERSE 9..0 LOOP
    ts_chars := substring(crockford from ((ts_tmp % 32)::int + 1) for 1) || ts_chars;
    ts_tmp := ts_tmp / 32;
  END LOOP;
  rand_bytes := gen_random_bytes(10);
  rand_chars := '';
  FOR i IN 0..9 LOOP
    byte_val := get_byte(rand_bytes, i) % 32;
    rand_chars := rand_chars || substring(crockford from (byte_val + 1) for 1);
  END LOOP;
  edge_id := ts_chars || rand_chars;
  
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, status, attributes, sort_order, created_at, updated_at)
  VALUES (edge_id, '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'etmpl_lq_character_in_scene', nurse_id, first_practice_id, 'active', '{"role_in_scene": "observer"}'::jsonb, 1, now_epoch, now_epoch);

  -- 4. Nurse -> nurse-interaction (solo interaction target)
  ts_ms := ts_ms + 1;
  ts_tmp := ts_ms;
  ts_chars := '';
  FOR i IN REVERSE 9..0 LOOP
    ts_chars := substring(crockford from ((ts_tmp % 32)::int + 1) for 1) || ts_chars;
    ts_tmp := ts_tmp / 32;
  END LOOP;
  rand_bytes := gen_random_bytes(10);
  rand_chars := '';
  FOR i IN 0..9 LOOP
    byte_val := get_byte(rand_bytes, i) % 32;
    rand_chars := rand_chars || substring(crockford from (byte_val + 1) for 1);
  END LOOP;
  edge_id := ts_chars || rand_chars;
  
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, status, attributes, sort_order, created_at, updated_at)
  VALUES (edge_id, '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'etmpl_lq_character_in_scene', nurse_id, nurse_interaction_id, 'active', '{"role_in_scene": "solo interaction target"}'::jsonb, 1, now_epoch, now_epoch);

  -- 5. Nurse -> hallway (encountered during exploration)
  ts_ms := ts_ms + 1;
  ts_tmp := ts_ms;
  ts_chars := '';
  FOR i IN REVERSE 9..0 LOOP
    ts_chars := substring(crockford from ((ts_tmp % 32)::int + 1) for 1) || ts_chars;
    ts_tmp := ts_tmp / 32;
  END LOOP;
  rand_bytes := gen_random_bytes(10);
  rand_chars := '';
  FOR i IN 0..9 LOOP
    byte_val := get_byte(rand_bytes, i) % 32;
    rand_chars := rand_chars || substring(crockford from (byte_val + 1) for 1);
  END LOOP;
  edge_id := ts_chars || rand_chars;
  
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, status, attributes, sort_order, created_at, updated_at)
  VALUES (edge_id, '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'etmpl_lq_character_in_scene', nurse_id, hallway_id, 'active', '{"role_in_scene": "encountered during exploration"}'::jsonb, 1, now_epoch, now_epoch);

  -- === HELPER edges (3 scenes) ===

  -- 6. Helper -> meet-nurse (arrives to coach player)
  ts_ms := ts_ms + 1;
  ts_tmp := ts_ms;
  ts_chars := '';
  FOR i IN REVERSE 9..0 LOOP
    ts_chars := substring(crockford from ((ts_tmp % 32)::int + 1) for 1) || ts_chars;
    ts_tmp := ts_tmp / 32;
  END LOOP;
  rand_bytes := gen_random_bytes(10);
  rand_chars := '';
  FOR i IN 0..9 LOOP
    byte_val := get_byte(rand_bytes, i) % 32;
    rand_chars := rand_chars || substring(crockford from (byte_val + 1) for 1);
  END LOOP;
  edge_id := ts_chars || rand_chars;
  
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, status, attributes, sort_order, created_at, updated_at)
  VALUES (edge_id, '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'etmpl_lq_character_in_scene', helper_id, meet_nurse_id, 'active', '{"role_in_scene": "bilingual coach"}'::jsonb, 2, now_epoch, now_epoch);

  -- 7. Helper -> helper-arrives (introduction scene)
  ts_ms := ts_ms + 1;
  ts_tmp := ts_ms;
  ts_chars := '';
  FOR i IN REVERSE 9..0 LOOP
    ts_chars := substring(crockford from ((ts_tmp % 32)::int + 1) for 1) || ts_chars;
    ts_tmp := ts_tmp / 32;
  END LOOP;
  rand_bytes := gen_random_bytes(10);
  rand_chars := '';
  FOR i IN 0..9 LOOP
    byte_val := get_byte(rand_bytes, i) % 32;
    rand_chars := rand_chars || substring(crockford from (byte_val + 1) for 1);
  END LOOP;
  edge_id := ts_chars || rand_chars;
  
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, status, attributes, sort_order, created_at, updated_at)
  VALUES (edge_id, '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'etmpl_lq_character_in_scene', helper_id, helper_arrives_id, 'active', '{"role_in_scene": "primary interaction"}'::jsonb, 2, now_epoch, now_epoch);

  -- 8. Helper -> first-practice (coaching practice)
  ts_ms := ts_ms + 1;
  ts_tmp := ts_ms;
  ts_chars := '';
  FOR i IN REVERSE 9..0 LOOP
    ts_chars := substring(crockford from ((ts_tmp % 32)::int + 1) for 1) || ts_chars;
    ts_tmp := ts_tmp / 32;
  END LOOP;
  rand_bytes := gen_random_bytes(10);
  rand_chars := '';
  FOR i IN 0..9 LOOP
    byte_val := get_byte(rand_bytes, i) % 32;
    rand_chars := rand_chars || substring(crockford from (byte_val + 1) for 1);
  END LOOP;
  edge_id := ts_chars || rand_chars;
  
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, status, attributes, sort_order, created_at, updated_at)
  VALUES (edge_id, '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'etmpl_lq_character_in_scene', helper_id, first_practice_id, 'active', '{"role_in_scene": "practice coach"}'::jsonb, 2, now_epoch, now_epoch);

  -- === HANDLER edge (1 scene) ===

  -- 9. Handler -> dream-sequence-1 (drill instructor)
  ts_ms := ts_ms + 1;
  ts_tmp := ts_ms;
  ts_chars := '';
  FOR i IN REVERSE 9..0 LOOP
    ts_chars := substring(crockford from ((ts_tmp % 32)::int + 1) for 1) || ts_chars;
    ts_tmp := ts_tmp / 32;
  END LOOP;
  rand_bytes := gen_random_bytes(10);
  rand_chars := '';
  FOR i IN 0..9 LOOP
    byte_val := get_byte(rand_bytes, i) % 32;
    rand_chars := rand_chars || substring(crockford from (byte_val + 1) for 1);
  END LOOP;
  edge_id := ts_chars || rand_chars;
  
  INSERT INTO edges (id, company_id, template_id, source_id, target_id, status, attributes, sort_order, created_at, updated_at)
  VALUES (edge_id, '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'etmpl_lq_character_in_scene', handler_id, dream_seq_id, 'active', '{"role_in_scene": "drill instructor"}'::jsonb, 1, now_epoch, now_epoch);

END $$;
