# T010 — Enable pgvector and add embedding column to entities

## Attempt 1
**Approach:** Enable pgvector extension. Add embedding vector(1536) column to entities. Create HNSW index for cosine similarity (works on empty tables unlike ivfflat).

**What was done:**
1. Applied migration `enable_pgvector_add_embeddings` via MCP
2. Enabled pgvector extension
3. Added nullable `embedding vector(1536)` column to entities
4. Created HNSW index with vector_cosine_ops (better query performance than ivfflat, works on empty tables)

**Result:** Success
