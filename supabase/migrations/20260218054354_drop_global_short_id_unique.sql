
-- Drop global UNIQUE constraint on short_id.
-- Short_id uniqueness is per-project, enforced at application layer
-- via contains edges. The regular index (idx_entities_short_id) remains
-- for query performance.
ALTER TABLE public.entities DROP CONSTRAINT entities_short_id_key;
