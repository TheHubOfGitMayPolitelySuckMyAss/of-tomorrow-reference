# T082 — Pull existing Supabase migrations into local supabase/migrations/ files

## Attempt 1
**Approach:** Query supabase_migrations.schema_migrations table to retrieve all existing migration SQL (version, name, statements columns). Write each migration as a timestamped .sql file in supabase/migrations/ using the format {version}_{name}.sql. Verify the resulting migration set against the live schema.

**What was done:**
1. Queried `supabase_migrations.schema_migrations` via execute_sql to get all 38 migrations with their full SQL statements.
2. Parsed the JSON result and wrote each migration as a `.sql` file in `supabase/migrations/` with the naming format `{version}_{name}.sql`.
3. Verified completeness:
   - 38 migration files written matching 38 rows in the DB migration history.
   - All 12 base tables present in live schema are created by the migrations (entity_templates, entities, edge_templates, edges, process_templates, processes, stocks_and_flows, feedback_loop_templates, entity_history, chat_sessions, chat_messages, build_runs).
   - All 13 views in live schema are created by the migrations (project_entities, project_edges, lq_chapters, lq_scenes, lq_interactions, lq_players, lq_badges, lq_characters, lq_dream_sequences, lq_narrator_lines, lq_scores, lq_story_choices, lq_voice_preferences).
   - Column-level verification on entities table confirmed all 25 columns match (including embedding vector from pgvector migration and short_id uniqueness dropped by migration 15).

**Result:** Success
