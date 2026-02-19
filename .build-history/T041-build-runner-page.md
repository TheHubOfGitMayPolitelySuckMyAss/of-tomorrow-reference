# T041 — Build build runner page

## Attempt 1
**Approach:** Build a build runner page with:
1. "Run Next Task" and "Run All Eligible" buttons that spawn loop.ts via an API route
2. SSE streaming of stdout/stderr from the spawned process
3. Terminal-style display with ANSI color support
4. Persisted build output history in a new `build_runs` table
5. Build history sidebar with status badges and duration

Architecture:
- API route at `/api/build-runner` (POST to start, DELETE to cancel, GET to check status)
- POST spawns `npx tsx src/loop.ts` as a child process, streams output via SSE
- Server actions for CRUD on `build_runs` table (Supabase)
- Client page with terminal UI (black background, monospace, color-coded output), run controls, and history sidebar
- Added "Build" nav item to sidebar between "Graph" and "Logs"
- Created `build_runs` migration with RLS

Files created/modified:
- `src/app/api/build-runner/route.ts` — SSE API route (POST/DELETE/GET)
- `src/app/build/page.tsx` — Server component page
- `src/app/build/build-client.tsx` — Client component with terminal display
- `src/app/build/actions.ts` — Server actions for build_runs CRUD
- `src/components/app-sidebar.tsx` — Added Build nav item
- `src/lib/database.types.ts` — Added build_runs table types
- Supabase migration: `create_build_runs_table`

**Result:** Success

All tests pass (pre-existing embeddings test failure unrelated). Next.js build compiles successfully with the new `/build` page and `/api/build-runner` route registered.
