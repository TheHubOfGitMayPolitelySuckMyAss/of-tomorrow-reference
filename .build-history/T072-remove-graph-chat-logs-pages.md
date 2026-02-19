# T072 — Remove Graph, Chat, and Logs pages and update nav

## Attempt 1
**Approach:** Delete src/app/graph/, src/app/chat/, src/app/logs/ page directories (preserving src/app/api/logs/). Remove Graph, Chat, Logs nav items from sidebar. Move Settings after Build. Update dashboard link that pointed to /logs. Uninstall @xyflow/react (only used by graph page). Run npm run build to verify.

**What was done:**
- Deleted `src/app/graph/` (3 files: page.tsx, graph-client.tsx, actions.ts)
- Deleted `src/app/chat/` (3 files: page.tsx, chat-client.tsx, actions.ts)
- Deleted `src/app/logs/` (3 files: page.tsx, logs-client.tsx, actions.ts)
- Preserved `src/app/api/logs/route.ts` (consumed by dashboard and task detail)
- Updated `src/components/app-sidebar.tsx`: removed Graph, Chat, Logs nav items and unused icon imports (ScrollText, Network, MessageSquare). Nav order: Dashboard, Tasks, Decisions, Build, Settings.
- Updated `src/app/dashboard/dashboard-client.tsx`: changed "View Logs" quick action button to "View Build" pointing to /build
- Uninstalled `@xyflow/react` from package.json (only used by graph page)
- Next.js compilation succeeds (pre-existing TS error in push.ts is unrelated)
- All 203 tests pass across 15 test files

**Result:** Success
