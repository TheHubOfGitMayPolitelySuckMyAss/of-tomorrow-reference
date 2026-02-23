
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Add embedding column to entities (nullable — populated on create/update)
ALTER TABLE entities ADD COLUMN embedding vector(1536);

-- Note: ivfflat index requires rows to exist first (lists parameter needs data).
-- Using HNSW index instead which works on empty tables and has better query performance.
CREATE INDEX idx_entities_embedding ON entities USING hnsw (embedding vector_cosine_ops);
