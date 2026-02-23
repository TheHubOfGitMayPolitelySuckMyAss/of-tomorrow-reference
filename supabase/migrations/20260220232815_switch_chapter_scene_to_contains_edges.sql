
-- T035: Switch chapter-scene hierarchy from parent_id to contains edges (D031)
-- Part 1: Update etmpl_contains to allow chapter -> scene edges
UPDATE edge_templates
SET source_template_ids = source_template_ids || '["tmpl_lq_chapter"]'::jsonb,
    target_template_ids = target_template_ids || '["tmpl_lq_scene"]'::jsonb
WHERE id = 'etmpl_contains';

-- Part 2: Create contains edges from Chapter 1 to all 7 scene entities
-- Using gen_random_uuid + Crockford base32 for ULID-style IDs

-- Temporary function for ULID generation (same pattern as T004)
CREATE OR REPLACE FUNCTION _tmp_generate_ulid() RETURNS text AS $$
DECLARE
  timestamp_ms bigint;
  random_bytes bytea;
  encoding text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  result text := '';
  i integer;
  val bigint;
BEGIN
  timestamp_ms := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  -- Encode 48-bit timestamp (10 chars)
  FOR i IN REVERSE 9..0 LOOP
    result := result || substr(encoding, (timestamp_ms % 32)::integer + 1, 1);
    timestamp_ms := timestamp_ms / 32;
  END LOOP;
  -- Reverse timestamp portion
  result := reverse(result);
  -- Encode 80-bit random (16 chars)
  random_bytes := gen_random_bytes(10);
  FOR i IN 0..9 LOOP
    val := get_byte(random_bytes, i);
    result := result || substr(encoding, ((val >> 3) % 32)::integer + 1, 1);
    IF i < 9 THEN
      result := result || substr(encoding, (((val & 7) << 2) | (get_byte(random_bytes, i + 1) >> 6))::integer + 1, 1);
    ELSE
      result := result || substr(encoding, ((val & 7) << 2)::integer + 1, 1);
    END IF;
  END LOOP;
  -- Trim to 26 chars (standard ULID length)
  RETURN substring(result from 1 for 26);
END;
$$ LANGUAGE plpgsql VOLATILE;

-- Chapter 1 ID
DO $$
DECLARE
  chapter_id text := '01KHYHBCT6Z43A44SPPGSG5PG3';
  company_id text := '01KHPEJBDJSFK1Z6F4X1EBC10Q';
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
  scene_ids text[] := ARRAY[
    '01KHYHBCTBSVDJYAPHAS6XJFFE',  -- wake-up (sort 1)
    '01KHYHBCTD9P8Z6N55FGESV8GR',  -- meet-nurse (sort 2)
    '01KHYHBCTFN5ST2317YTT8SYH2',  -- helper-arrives (sort 3)
    '01KHYHBCTHR252B4C6CE9Y0QPE',  -- first-practice (sort 4)
    '01KHYHBCTN14W0BMD34Y1ZEC3S',  -- nurse-interaction (sort 5)
    '01KHYHBCTQCWGWXFJKTNYTH5A6',  -- hallway (sort 6)
    '01KHYHBCTTJ4X78MTDQDSFVB6E'   -- dream-sequence-1 (sort 7)
  ];
  i integer;
BEGIN
  FOR i IN 1..array_length(scene_ids, 1) LOOP
    INSERT INTO edges (id, company_id, template_id, source_id, target_id, attributes, status, sort_order, created_at, updated_at)
    VALUES (
      _tmp_generate_ulid(),
      company_id,
      'etmpl_contains',
      chapter_id,
      scene_ids[i],
      '{}'::jsonb,
      'active',
      i,
      now_ms,
      now_ms
    );
  END LOOP;
END $$;

-- Part 3: Clear parent_id on all 7 scene entities
UPDATE entities
SET parent_id = NULL,
    updated_at = (extract(epoch from now()) * 1000)::bigint
WHERE parent_id = '01KHYHBCT6Z43A44SPPGSG5PG3'
  AND template_id = 'tmpl_lq_scene';

-- Cleanup temporary function
DROP FUNCTION IF EXISTS _tmp_generate_ulid();
