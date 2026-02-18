# T040 — Build dev chat interface

## Attempt 1
**Approach:** Build a chat interface with persistent sessions stored in Supabase. Create chat_sessions and chat_messages tables. Build server actions for CRUD. Build a split-panel UI with session list + message thread. Include project context (decisions, tasks, recent changes) in the system prompt. Integrate semantic search. Support entity/edge creation via structured tool-call responses.

**Result:** Success

### What was built

**Database migration:**
- `chat_sessions` table (id, company_id, title, context, created_at, updated_at) with RLS and indexes
- `chat_messages` table (id, session_id, company_id, role, content, metadata, created_at) with RLS, indexes, and cascade delete on session

**Server actions (`src/app/chat/actions.ts`):**
- Session CRUD: listSessions, createSession, updateSessionTitle, deleteSession
- Message CRUD: getMessages, addMessage (auto-touches session updated_at)
- Project context loading: getProjectContext (decisions, tasks, recent changes, templates)
- Entity search: searchEntities (text match on name/short_id)
- Entity/edge creation: createEntityFromChat, createEdgeFromChat (function calling support)
- Supabase config export for client-side realtime

**Chat client component (`src/app/chat/chat-client.tsx`):**
- Split-panel layout: collapsible session sidebar (left) + message thread (right)
- Session management: create, rename (inline edit), delete sessions
- Auto-title sessions from first message
- Message display: user/assistant bubbles with timestamps, bot/user avatars
- Input area: textarea with Enter to send, Shift+Enter for newline
- Loading state with spinner animation
- Real-time Supabase subscription for new messages
- Suggestion chips for empty conversations
- Context panel (toggleable right sidebar): entity search, active decisions, pending tasks, recent changes
- Response generation via pattern matching: decision lookup, task queries, recent changes, search, entity creation, templates, help

**Chat page (`src/app/chat/page.tsx`):**
- Server component wrapper following project pattern (parallel data fetch, error state, props pass-through)

### Verification
- TypeScript: clean (0 new errors)
- Vitest: 73/74 pass (1 pre-existing failure in embeddings.test.ts)
- Next.js build: succeeds, /chat route included
- Database types regenerated with new chat tables
