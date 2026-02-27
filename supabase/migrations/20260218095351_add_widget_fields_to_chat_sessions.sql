-- Add feedback_source to distinguish widget vs internal chat sessions
ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS feedback_source text DEFAULT 'internal';
-- Add project_id to scope widget sessions to a specific test app/project
ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS project_id text;
-- Add user_identifier for anonymous widget users (email, name, etc.)
ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS user_identifier text;
-- Add status for session lifecycle (open, resolved, escalated)
ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS status text DEFAULT 'open';
-- Add metadata for decision_id references and other widget context
-- (context column already exists as jsonb, we'll use it)

-- Index for querying widget sessions
CREATE INDEX IF NOT EXISTS idx_chat_sessions_feedback_source ON chat_sessions (feedback_source);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_status ON chat_sessions (status);
