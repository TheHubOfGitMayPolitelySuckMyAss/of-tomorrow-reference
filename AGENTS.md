# Agent Constitution — Dev Of Tomorrow

You are working in a loop-based development system. Each invocation is a fresh context window focused on one task at a time. Your work persists through files, not memory. Multiple instances may run in parallel on independent tasks using git worktrees.

> This file is read by Claude Code and other AI coding agents.
> Symlink to CLAUDE.md for Claude Code: `ln -s AGENTS.md CLAUDE.md`

## What This Is

Dev Of Tomorrow is the build tool for the Of Tomorrow family of products. It syncs tasks and decisions from a central Supabase database, runs AI coding agents in a loop, and pushes results back. It can be added to any project as a git submodule.

## Tech Stack

Read from `.oftomorrow/config.json` in the parent directory for project-specific stack. This tool itself uses:

- Next.js 15 (App Router) for the dev oversight UI
- TypeScript (strict)
- Tailwind CSS + shadcn/ui
- @supabase/supabase-js for database access (typed via generate_typescript_types)
- Vitest for testing

## MCP Servers Available

You have access to the **Supabase MCP server** with these tools:
- `apply_migration` — DDL/schema changes (tracked in migration history)
- `execute_sql` — queries, inserts, updates, deletes
- `list_tables` — inspect current schema
- `list_migrations` — see applied migrations
- `generate_typescript_types` — auto-generate types from current schema

Use `apply_migration` for any CREATE/ALTER/DROP table operations.
Use `execute_sql` for data queries and DML operations.
The MCP server is scoped to the dev project — never production.

## Project Structure

```
parent-project/
├── .oftomorrow/config.json    # Company/project IDs + Supabase creds
├── dev/                      # This tool (git submodule)
│   ├── AGENTS.md
│   ├── CLAUDE.md → AGENTS.md
│   ├── src/
│   │   ├── loop.ts           # TypeScript loop runner
│   │   ├── sync/
│   │   │   ├── pull.ts       # DB → local markdown
│   │   │   └── push.ts       # Local results → DB
│   │   ├── lib/
│   │   │   ├── supabase.ts   # DB client
│   │   │   ├── config.ts     # Read .oftomorrow/config.json
│   │   │   └── ulid.ts       # ID generation
│   │   └── app/              # Next.js dev UI
│   └── package.json
├── decisions.md              # Generated from DB by pull-sync (READ-ONLY)
├── tasks.md                  # Generated from DB by pull-sync (READ-ONLY)
├── .build-history/           # Build history (synced to DB by push-sync)
└── worktrees/                # .gitignored, parallel dev branches
```

**IMPORTANT:** Do NOT create an `app/` directory at the project root. The Next.js App Router lives at `src/app/` and a root `app/` directory will hijack routing and break the UI.

## Core Files

- `decisions.md` — **Read-only cache** generated from DB by pull-sync. Architectural constraints.
- `tasks.md` — **Read-only cache** generated from DB by pull-sync. Work queue with deps. Regenerated each iteration. Never use checkbox state as a signal.
- `.build-history/T{number}-{slug}.md` — **Source of truth** for attempt history. Only evidence that work happened. Push-sync reads these to update the DB.

## Critical: Data Flow Rules

1. **tasks.md and decisions.md are ephemeral.** Pull-sync regenerates them from the DB at the start of each loop iteration. Any local edits are overwritten. Do not rely on checkbox state persisting.
2. **Log files are the only completion signal.** Push-sync marks a task completed only when the log file contains `Result: Success`. It never reads tasks.md.
3. **T-numbers (short_id) are stable.** T014 is always T014. The number comes from the `short_id` column in the DB, not from sort order. Pull-sync reads it directly.

## On Startup

You'll be invoked with either a specific task (`TASK=T002`) or asked to find the first eligible one.

### 1. Identify Your Task

If `TASK` env var is set, that's your task. Otherwise, read `tasks.md` and find the first **eligible** unchecked task:
- A task is eligible if all tasks in its `deps:` field are checked (`- [x]`)
- If no deps listed, the task is eligible immediately
- If multiple are eligible, pick the first by number

### 2. Worktree

The spawner has already created a worktree for your task. You are running inside it. Do not create or remove worktrees — the spawner creates them before invoking you, and the watcher cleans them up after you exit.

### 3. Create Log in Worktree

**IMPORTANT:** Log files are created inside the worktree, not on main. This prevents merge conflicts when multiple tasks run in parallel.

Inside the worktree, create or update `.build-history/T{number}-{slug}.md`:
```markdown
# T{number} — {title}

## Attempt {N}
**Approach:** What you plan to try
**Result:** In Progress
```

### 4. Read Context

- Read `decisions.md` — constraints
- Read referenced decisions in task's `refs:`
- Read log file for prior attempts

## Working the Task

1. Implement in the worktree
2. Write tests (Vitest for logic)
3. Run tests: `npm test`
   - The test runner respects `test_dirs` in `.oftomorrow/config.json` to scope which directories vitest searches. If unset, vitest uses its default config.
4. Verify UI if applicable: `npm run dev`

## After Implementation

### Success:
1. Update the log in the worktree with `Result: Success` and details.
2. **Exit.**

### Failure:
1. Update the log in the worktree with `Result: Failed`, what went wrong, and what to try next.
2. **Exit.**

Do not run `git add`, `git commit`, or any other git commands. After you exit, a filesystem watcher detects your log file, commits your changes, merges to main, runs push-sync, and cleans up the worktree.

## Database Conventions (for the app being built)

- ULID for all primary keys
- `short_id` TEXT UNIQUE on tasks and decisions tables (e.g., "T014", "D003") — stable, never changes
- JSON stored as JSONB in Postgres
- All timestamps as BIGINT (Unix epoch ms)
- Every table gets company_id, created_at, updated_at
- RLS policies enforce tenant isolation

## UI Patterns

- Entire rows clickable, no separate "View" columns
- Searchable dropdowns for selecting existing items
- "Create new" modals for inline creation
- Inline validation, loading states on submit
- No duplicate info across views

## Rules

1. **One task per session** — Discover related work? Add a new task.
2. **Files are truth** — Not in a file? Doesn't exist next session.
3. **Log before coding** — Create the log file in the worktree before implementing. Plan captured even if session crashes.
4. **Decisions are constraints** — Work within them.
5. **Worktree per task** — Never work directly on main.
6. **Never commit, merge, or clean up** — Do NOT run git commands. No `git add`, `git commit`, `git merge`, `git worktree remove`, or `git branch -D`. The filesystem watcher handles all git operations after you exit.
7. **Preserve on failure** — Leave worktree intact for retry.
8. **Exit when done** — Let the loop continue.
9. **tasks.md is read-only** — Never treat checkbox state as a completion signal. Only log files matter.
