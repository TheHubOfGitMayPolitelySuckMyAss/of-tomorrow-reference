# Decisions

---

### D001 — Supabase Postgres as central database

**Rationale:** Multiple clients (web UI, dev tool instances, Discord bot, embedded widgets) need the same data simultaneously. Supabase gives us hosted Postgres with built-in API, RLS for multi-tenant isolation, real-time subscriptions, and auth. Already proven in the v1 app-builder. Local development via Supabase CLI + Docker.

---

### D002 — ULID for all primary keys

**Rationale:** Time-sortable without a sequence, no coordination needed between writers, human-readable timestamps embedded. Use the ulid npm package via a shared generateId() helper.

---

### D003 — Eight core tables: the systems framework schema

**Rationale:** The entire platform is modeled with 8 tables: entity_templates, entities, edge_templates, edges, process_templates, processes, stocks_and_flows, feedback_loop_templates. Entity types, relationship types, process structures, and feedback loops are all defined in data (JSONB), not in schema. Adding a new concept is an INSERT, not a migration. See the Systems Framework document for full schema definitions.

---

### D004 — JSONB with schema validation for type flexibility

**Rationale:** Entity templates define attribute_schema, input_schema, and output_schema as JSON Schema objects. All schemas recursively resolve to primitive types: string, number, boolean, date, url, image, video, audio, file (plus compound types array and object whose leaves must be primitives). Validation via ajv at the application layer.

---

### D005 — Everything is an entity, differentiated by template

**Rationale:** Businesses, tasks, workers, decisions, experiments, contacts, certifications, notes — all rows in the entities table, differentiated by template_id. Any query, dashboard, or API works uniformly across all types.

---

### D006 — Edges as first-class connections

**Rationale:** All relationships between entities live in the edges table, typed by edge_template. Dependencies, ownership, measurements, triggers, annotations — all the same structure. System topology is queryable and visualizable.

---

### D007 — The learning loop is hardcoded behavior, not configurable

**Rationale:** Entity templates with requires_prediction = true enforce that the prediction field must be populated before status can transition to any lifecycle state marked is_executing = true. Predictions are immutable once set. NOT configurable.

---

### D008 — Process templates define workflows as directed step graphs

**Rationale:** A process template is a reusable workflow blueprint: steps referencing entity templates, with routing logic between them (static or LLM-driven). Versioned and performance-tracked.

---

### D009 — LLMs drive process routing, feedback evaluation, and validation

**Rationale:** Schema defines what's possible. LLMs decide what's appropriate. Applies to: process routing, feedback evaluation, semantic I/O validation, stock interpretation, task decomposition, entity creation from unstructured input. All decisions logged with reasoning.

---

### D010 — Feedback loops are LLM-evaluated with constrained action menus

**Rationale:** Loop templates define observation triggers, natural language criteria, and constrained actions. Confidence threshold controls human escalation. Evaluations logged as loop_evaluation entities.

---

### D011 — Stocks and flows separated: config on entity, observations in table

**Rationale:** Stock observation config (schedule, source, normal range, alerts) on entity's stock_observations attribute. Periodic observations in stocks_and_flows table. Query most recent for current state; query range for trends.

---

### D012 — Notes are entities with annotates edges

**Rationale:** Qualitative observations as note entities connected via annotates edges. Searchable, includable in LLM evaluation context. Institutional knowledge accumulates over time.

---

### D013 — Experiments graduate to SOPs through confidence, never permanently

**Rationale:** Process templates start is_sop = false. Consistent results raise sop_confidence. Promotion at threshold (default 0.8). Never permanent — fork, change one variable, A/B test, promote winner.

---

### D014 — Kill by default

**Rationale:** Every experiment survives only by producing evidence. System tracks and flags low kill rates.

---

### D015 — Single-variable iteration at execution scale

**Rationale:** When decision = 'adjust', exactly one adjusted_variable documented. System warns on multi-variable changes.

---

### D016 — Multi-tenant from day one with company_id on every table

**Rationale:** RLS enforces isolation. Of Tomorrow is tenant #1.

---

### D017 — Next.js 15 App Router with server actions

**Rationale:** Full-stack TypeScript. Server actions for DB access. API routes only for external integrations. Proven in v1.

---

### D018 — The platform is itself a business in the portfolio

**Rationale:** Of Tomorrow Platform is entity #1 of type business. Its development and scaling tracked as experiments and processes within itself.

---

### D019 — Prediction accuracy as meta-metric

**Rationale:** Track average absolute delta by month, entity template type, experiment scale. Displayed on dashboard. If not improving, the system isn't learning.

---

### D020 — Input/output schemas resolve recursively to primitive types

**Rationale:** Every leaf property must resolve to: string, number, boolean, date, url, image, video, audio, or file. Process step validation checks structural conformance (JSON Schema) and semantic adequacy (LLM).

---

### D021 — Dev tool as upgradable git submodule

**Rationale:** Reads .oftomorrow/config.json from parent. Decisions/tasks generated from DB. Upgrading = updating submodule. Proven in v1.

---

### D022 — Spawner + watcher split for agent lifecycle

**Rationale:** Spawner (loop.ts) discovers eligible tasks and launches agents — fire-and-forget. Watcher (watcher.ts) handles commit, merge, sync, cleanup. Both independently restartable. Proven in v1.

---

### D023 — Log files are the sole completion signal

**Rationale:** Push-sync reads log files for "Result: Success" — never checkboxes or UI state. Proven in v1.

---

### D024 — Bridge period: markdown files as agent interface

**Rationale:** Pull-sync generates decisions.md and tasks.md from entities/edges. Results written back via push-sync. Markdown is an interface, not source of truth.

---

### D025 — Seeded defaults reproduce v1 functionality

**Rationale:** Fresh install seeds 14 entity templates, 15 edge templates, 7 process templates, 5 feedback loop templates. Working system immediately.

---

### D026 — Decisions as hypotheses with feedback logs

**Rationale:** Decision entities with statement, rationale, success_criteria, feedback_log. Status: active → challenged → revised → killed → ab_testing.

---

### D027 — Tasks are the universal work unit with I/O schemas

**Rationale:** Every piece of work is a task entity with assignee_type, I/O schemas, required certifications. Uniform tracking.

---

### D028 — Skills as certifications, not roles

**Rationale:** Workers have certifications at levels, not roles. Tasks require certifications at minimum levels. No role taxonomy.

---

### D029 — pgvector for semantic search across entities

**Rationale:** vector(1536) embedding column on entities. Generate on create/update. Enables "find similar experiments," "what decisions relate to Y," richer agent context. Supabase has pgvector built in.

---

### D030 — Large payload storage: inline small, object storage large

**Rationale:** Entity input_data/output_data < ~50KB inline JSONB. Larger payloads in Supabase Storage, referenced as {"type": "file", "url": "...", "mime_type": "..."}. Markdown preferred for large text.

---

### D031 — Entity history via Postgres trigger

**Rationale:** Trigger on entities captures status changes and attribute diffs to entity_history. Automatic, no application code dependency.

---

### D032 — Dark theme by default

**Rationale:** All UI uses dark theme as default. Tailwind dark mode classes as primary styling. Light mode supported but not default.

---

### D035 — Short IDs are unique per project, not globally

**Rationale:** Multiple projects under the same company need independent task/decision numbering. Since project membership is determined by contains edges (not a column on entities), a DB-level compound unique is not possible. Pull-sync scopes by project_id from config, ensuring each project sees only its own entities.

---

### D036 — Postgres views for project-scoped data access

**Rationale:** Multiple projects share the same Supabase instance and company_id. Without project scoping, the app-builder UI shows platform entities and vice versa. Views handle the join once at the DB layer — performant, consistent, and no risk of missing a filter in application code. RLS with per-user project access will be layered on top when worker access control is needed.

---

### D037 — Enable Supabase real-time on core tables

**Rationale:** The app-builder has 15 client components with real-time subscriptions but the supabase_realtime publication has zero tables registered. Must add core tables to the publication so postgres_changes events fire.

---

### D038 — Domain-specific views per tool role

**Rationale:** The old app-builder proved that a focused dev-workflow UI is more usable. Entity/edge plumbing is implementation detail. Users think in tasks and decisions, not entities and edges. No dead code — if it is not in the nav, delete it.

---

### D039 — Modals replace detail pages for tasks and decisions

**Rationale:** Separate detail pages with back buttons break user flow and require full page navigation to return to context.

---

### D040 — Rename display to App Builder Of Tomorrow with project name from settings

**Rationale:** The sidebar header is hardcoded to Of Tomorrow / Platform. The app-builder is one tool within the larger Of Tomorrow Platform — the display name should reflect this.

---

### D041 — Build History replaces Logs everywhere

**Rationale:** The standalone Logs page duplicates task information already visible in the Tasks list and Build page. There are 19+ references across 9 files that must be updated.

---

### D042 — Remove Graph, Chat, and Logs pages

**Rationale:** Graph lacks click-to-detail interactivity and is unreadable at current entity density. Chat is a local pattern-matching engine weaker than Claude Code/Cowork for project queries.

---

### D043 — Bulk import uses existing markdown format with validation preview

**Rationale:** The format is already proven across 69 tasks and 32 decisions. Same format for both single-item and bulk-add modals.

---

### D044 — Tests page for viewing full test results

**Rationale:** The test-health API endpoint (T068) exists but only surfaces as a dashboard card showing passed/total. Useful for monitoring test health during active development.

---

### D045 — Version-controlled database migrations

**Rationale:** Currently all migrations exist only in Supabase's server-side migration history with no local files in either repo. This means the schema cannot be recreated from the repo alone, schema changes bypass git and code review, and there is no way to spin up a local dev database with the same schema.

---

### D046 — Tests page calls vitest directly, no HTTP self-call

**Rationale:** The server action in src/app/tests/actions.ts should not make an HTTP round-trip to its own API route at a hardcoded port. Extract the runTests() function from src/app/api/test-health/route.ts into a shared src/lib/test-runner.ts, and import it directly in the tests page server action. This eliminates the port dependency and the antipattern of a server component calling its own HTTP endpoint.

---

### D047 — Recent Activity from database with real-time updates

**Rationale:** The file-based Recent Activity misses status transitions (pending, in_progress) because .build-history/ logs only appear on completion. Querying the entities table ordered by updated_at captures all state changes. The existing Supabase Realtime subscription on the dashboard already triggers refreshData() on entity changes — Recent Activity should be included in that server action refresh so it updates automatically.

---

### D048 — Auto-rerun tests on entity status changes with debounce

**Rationale:** When the Supabase Realtime subscription fires for entity status changes (task completed, code changed), tests should re-run to keep the dashboard health indicator current. A 30-second debounce prevents excessive runs. The test health card should show a re-running state during execution.

---

### D049 — Persistent build terminal with background process tracking

**Rationale:** The build terminal needs to persist across page navigation so users can leave and return to see progress. Spawn loop and watcher as detached processes that write stdout/stderr to log files. Track PIDs in a state file. On the Build page, use SSE to tail the active log file. On page load, read the existing log file for catch-up. Add process health checks and auto-start watcher if not running when loop starts. Use xterm.js for rendering with proper ANSI support and scrollback buffer.

---

### D050 — AI-assisted test fixing with auto-start and interactive chat

**Rationale:** When tests fail, users need a quick way to get AI help. A Fix Tests button on the tests page opens a modal that auto-starts a Claude Code session pre-loaded with test failure context (failed test names, error messages, relevant source files). The session starts automatically but the user can type messages to provide additional context or guide the fix. Uses SSE streaming similar to the build runner for output display.

---

### D051 — Rerun tests automatically when Fix Tests session completes

**Rationale:** Waiting to close the modal before seeing updated test results slows the feedback loop. Triggering a rerun when the AI session status becomes done means results refresh in the background while the user reviews the fix output.

---

### D052 — Fix Tests modal status badge positioned away from close button

**Rationale:** The status indicator overlaps with the dialog close X button, making both harder to click and read. Move it to a distinct position.

---

### D053 — Test summary cards filter results by status on click

**Rationale:** When debugging failures, users want to see only failing tests without scrolling past passing ones. Clicking the Failed card should filter to failed files only. Clicking Total clears the filter.

---

### D054 — Max parallel selector on Build page for Run All Eligible

**Rationale:** Users need to control agent parallelism from the UI without touching CLI flags. The API already supports the maxParallel parameter — just needs a UI control.

---

### D055 — Single SSE stream owner for build terminal

**Rationale:** Two simultaneous SSE connections (useEffect + startBuild) cause every line to render twice. AbortController.abort() does not reliably terminate an established ReadableStream reader.

---

### D056 — Log files stored per-project with rotation

**Rationale:** Shared /tmp paths collide when multiple app-builders run on the same machine. Per-project logs also preserve build history.

---

### D057 — Tail last 1000 lines on load with jump-to-live button

**Rationale:** Loading entire logs from offset=0 is slow for long-running builds. Users need a way to return to live output after scrolling up.

---

### D058 — Default sort order is short_id descending

**Rationale:** Newest items should appear on page 1. Tasks currently sort ASC which buries recent work. Consistent short_id DESC across both pages.

---

### D059 — Build history updates automatically without manual refresh

**Rationale:** Users should not have to manually refresh to see new build results during an active session.

---

### D060 — Unified build controls with mode and parallelism dropdowns

**Rationale:** Three separate buttons clutter the header. A single action button with config dropdowns is cleaner.

---

### D061 — Track rotated build logs, ignore active logs and PID state

**Rationale:** Rotated logs (*-*.log) are closed files created at process spawn time — they never change after creation, so they are safe to track and will not cause worktree merge conflicts. Active logs (loop.log, watcher.log) are being written to by running processes and processes.json contains ephemeral PID state — both change frequently and would conflict during worktree merges.

---

### D062 — Close SSE stream after idle period when process is not running

**Rationale:** The SSE stream endpoint polls the log file every 500ms indefinitely. Once the loop/watcher process exits, no new data will appear, but the stream keeps running — generating ~2 requests/second of useless I/O. Adding an idle timeout with process-awareness lets the server close the connection cleanly.

---

### D063 — Reduce polling to near-zero when build page is idle

**Rationale:** When no process is running, the build page generates ~22 requests/minute (3s status poll + 30s history poll). Status polling should ramp from 3s to 30s when idle. Build history polling should stop entirely until a build starts.

---

### D064 — Configurable test directories in project config

**Rationale:** Different projects organize tests differently — some at root, some in src/, some across multiple directories like plugins/, server/, client/. The app-builder needs to support all layouts since it runs as a submodule across projects.

---

### D065 — Split-screen terminal for loop and watcher logs

**Rationale:** Switching between loop and watcher logs loses context. A side-by-side view lets users monitor both streams simultaneously without losing sight of either process.

---

### D066 — Commit rotated build logs before worktree creation

**Rationale:** When the loop rotates log files (loop.log to loop-{epoch}.log), the rotated files sit uncommitted. Creating worktrees with uncommitted files in .build-history/logs/ can cause merge conflicts or data loss.

---

### D067 — Flexible result format detection with normalization on merge

**Rationale:** Agents occasionally write result lines that do not match the exact **Result:** Success format (e.g., missing bold markers, different casing, extra whitespace). Broadening parsing prevents missed completions while normalization ensures consistency in committed logs.

---

### D068 — Edit mode in detail modal for non-completed tasks and non-active decisions

**Rationale:** Users need to update task priority, status (e.g. draft to pending), instructions, and decision fields without direct DB access. Completed tasks and active decisions are stable records that should not be casually modified. Edit mode reuses existing form patterns from the add modals and the existing updateEntity() function.

---

### D069 — Parsers and push-sync accept business-prefixed short_ids

**Rationale:** Parent projects may namespace tasks and decisions by business using a prefix format like PUB-T001 or LQ-D003. The prefix is 2-5 uppercase letters followed by a hyphen. The task parser (parse-tasks.ts), decision parser (parse-decisions.ts), and push-sync (push.ts) must accept these prefixed IDs in addition to unprefixed ones (T001, D001). This keeps the dev tool reusable across projects that use business namespacing without breaking existing unprefixed projects.

---

### D070 — Default sort order on Tasks and Decisions list pages is updated_at DESC

**Rationale:** With business-prefixed short_ids (e.g., PUB-T001), lexicographic sorting on short_id puts prefixed tasks after all unprefixed ones, making recently added items hard to find. Sorting by updated_at DESC matches the dashboard's Recent Activity behavior and surfaces the most relevant items first regardless of prefix or numbering scheme. This supersedes D058 (short_id DESC).

---

### D071 — Bulk-add short IDs are always auto-numbered, preserving prefix

**Rationale:** Currently bulk-add parsers require users to type full IDs like T001 or D001, but the number is discarded and auto-assigned anyway (only prefixed IDs like PUB-T001 are preserved). This creates confusion — Claude Chat and human users naturally write bare headings like ### Name or - [ ] **Title**. The fix: always auto-assign the numeric portion, but preserve any project prefix (PUB-, DR-, etc). This means - [ ] **PUB-T001** — Title becomes PUB-T003 (next available), and bare headings without IDs also get auto-assigned. Must be implemented consistently in both the app-builder and platform codebases.

---
