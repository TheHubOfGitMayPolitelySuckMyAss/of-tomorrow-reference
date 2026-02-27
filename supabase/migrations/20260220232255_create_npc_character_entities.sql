-- Create NPC character entities for nurse, helper, and handler
-- Uses inline ULID generation (same pattern as T004)

DO $$
DECLARE
  ts_ms bigint := (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint;
  ts_chars text;
  rand_bytes bytea;
  rand_chars text;
  nurse_id text;
  helper_id text;
  handler_id text;
  crockford text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  i int;
  ts_tmp bigint;
  byte_val int;
BEGIN
  -- Generate ULID for nurse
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
  -- Deterministic suffix for nurse
  nurse_id := ts_chars || 'NRS' || substring(rand_chars from 4);

  -- Generate ULID for helper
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
  helper_id := ts_chars || 'HLP' || substring(rand_chars from 4);

  -- Generate ULID for handler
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
  handler_id := ts_chars || 'HDL' || substring(rand_chars from 4);

  -- Insert nurse
  INSERT INTO entities (id, company_id, template_id, name, short_id, status, attributes, created_at, updated_at)
  VALUES (
    nurse_id,
    '01KHPEJBDJSFK1Z6F4X1EBC10Q',
    'tmpl_lq_npc_character',
    'Nurse',
    'nurse',
    'published',
    jsonb_build_object(
      'voice_id', 'placeholder_nurse',
      'language', 'es-MX',
      'character_role', 'nurse',
      'description', 'A kind but busy hospital nurse who speaks only Spanish. She is the first person the player interacts with and becomes a recurring presence throughout Chapter 1.'
    ),
    EXTRACT(EPOCH FROM clock_timestamp())::bigint,
    EXTRACT(EPOCH FROM clock_timestamp())::bigint
  );

  -- Insert helper (bilingual helper / señor Reyes)
  INSERT INTO entities (id, company_id, template_id, name, short_id, status, attributes, created_at, updated_at)
  VALUES (
    helper_id,
    '01KHPEJBDJSFK1Z6F4X1EBC10Q',
    'tmpl_lq_npc_character',
    'Helper',
    'helper',
    'published',
    jsonb_build_object(
      'voice_id', 'placeholder_helper',
      'language', 'en',
      'character_role', 'helper',
      'description', 'A bilingual visitor (señor Reyes) who arrives and coaches the player through their first Spanish interactions. Speaks both English and Spanish, bridging the gap for the player.'
    ),
    EXTRACT(EPOCH FROM clock_timestamp())::bigint,
    EXTRACT(EPOCH FROM clock_timestamp())::bigint
  );

  -- Insert handler
  INSERT INTO entities (id, company_id, template_id, name, short_id, status, attributes, created_at, updated_at)
  VALUES (
    handler_id,
    '01KHPEJBDJSFK1Z6F4X1EBC10Q',
    'tmpl_lq_npc_character',
    'Handler',
    'handler',
    'published',
    jsonb_build_object(
      'voice_id', 'placeholder_handler',
      'language', 'en',
      'character_role', 'handler',
      'description', 'A mysterious figure from the player''s forgotten past who appears in dream sequences. Drills Spanish phrases in a training-like setting, hinting at the player''s true identity.'
    ),
    EXTRACT(EPOCH FROM clock_timestamp())::bigint,
    EXTRACT(EPOCH FROM clock_timestamp())::bigint
  );
END $$;
