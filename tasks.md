# Tasks

---

## Uncategorized

- [x] **T082** — Pull existing Supabase migrations into local supabase/migrations/ files
  - refs: D045
  - Query the Supabase migration history (supabase_migrations.schema_migrations table) to retrieve all existing migration SQL. Write each migration as a timestamped .sql file in supabase/migrations/ (format: {version}_{name}.sql). If the SQL content is not available from the migration history, reconstruct the current schema by inspecting each table, view, function, trigger, and policy in the database and writing equivalent CREATE statements. Verify the resulting migration set is correct by comparing against the live schema. Add supabase/migrations/ to the repo.

- [x] **T083** — Fix table layout overflow on Decisions and Tasks list pages
  - The Decisions page table overflows horizontally because long statement text in the Statement column (no fixed width) combined with whitespace-nowrap on TableCell (shadcn default in src/components/ui/table.tsx:86) causes the table to grow wider than the viewport. This hides the Add Decision and Bulk Add buttons off-screen. The Tasks page has the same latent bug.

Fix:

1. src/app/decisions/decisions-client.tsx — Add truncate max-w-0 to the Statement TableCell (~line 210) and max-w-0 to the Statement TableHead (~line 173). This makes the column fill remaining space but truncate long text with ellipsis.

2. src/app/tasks/tasks-client.tsx — Add truncate max-w-0 to the Title TableCell (~line 283) and max-w-0 to the Title TableHead (~line 244). Same fix for consistency.

3. src/app/layout.tsx — Add overflow-hidden to the content wrapper (line 52): change flex-1 p-4 to flex-1 p-4 overflow-hidden as a safety net.

4. Add min-w-0 to the outer div with className space-y-4 wrapper in both client components to prevent flex children from overflowing.

Verification: npm run dev, navigate to localhost:3100/decisions and confirm Add Decision and Bulk Add buttons are visible in top right. Confirm long statements are truncated with ellipsis. Check /tasks page too. Narrow the browser — table should scroll within its container, not the whole page.

- [x] **T084** — Fix tests page by extracting shared test runner
  - refs: D046
  - The tests page is broken because src/app/tests/actions.ts:30 makes an HTTP call to http://localhost:3000/api/test-health but the app runs on a different port (e.g. 3100). The dashboard works because it uses a client-side relative fetch.

Fix:
1. Extract the runTests() function and cache logic from src/app/api/test-health/route.ts into a new shared module src/lib/test-runner.ts
2. Update src/app/api/test-health/route.ts to import runTests() and the cache from the shared module
3. Update src/app/tests/actions.ts to import and call runTests() directly instead of making an HTTP fetch. Remove the NEXT_PUBLIC_BASE_URL logic entirely.
4. The forceRefresh parameter should bypass the cache in the shared module (same as the refresh query param does now)
5. Verify: npm run dev on any port, navigate to /tests — page should load with test results. Also verify /api/test-health still works for the dashboard.

- [x] **T085** — Replace file-based Recent Activity with DB query
  - refs: D047
  - Dashboard Recent Activity currently reads from .build-history/ files via a client-side /api/logs fetch (dashboard-client.tsx lines 129-165). This only shows completion events. Replace with DB-driven activity that shows all status transitions.

Fix:
1. In src/app/dashboard/actions.ts: replace the recentLogs: [] placeholder (line 143) with a query on project_entities for tmpl_task ordered by updated_at DESC, limit 8. Return short_id, name, status, and updated_at for each.
2. Update the LogEntry type in actions.ts to match the new DB-sourced fields (shortId, title/name, status as resultStatus mapped appropriately, updated_at as timestamp).
3. In dashboard-client.tsx: remove the client-side useEffect that fetches /api/logs (lines 129-165). Instead use the recentLogs from the server-provided initialData, which already auto-refreshes via the existing Supabase Realtime subscription and refreshData() call.
4. Update the Recent Activity card rendering to display the new data format — show task short_id, name, status badge (using StatusBadge component), and relative time.
5. Verify: dashboard Recent Activity updates in real-time when task status changes in the DB.

- [x] **T086** — Auto-rerun dashboard tests on entity changes
  - refs: D048
  - The dashboard test health card fetches once on mount (dashboard-client.tsx lines 168-181) but never updates. When the Supabase Realtime subscription fires for entity changes, tests should re-run.

Fix:
1. In dashboard-client.tsx: move the test health fetch into a reusable function (e.g. refreshTestHealth)
2. Hook it into the existing Realtime subscription callback (around line 184-203). When entity changes fire, call refreshTestHealth with a 30-second debounce.
3. Implement debounce using useRef for a timer ID + setTimeout. Clear previous timer on each new event. Only fire after 30s of no new events.
4. Add isRefreshingTests state. Show a small spinner overlay or animation on the test health card while tests are re-running.
5. Call /api/test-health?refresh=true to bypass the 5-minute cache.
6. Prevent concurrent runs — if already refreshing, skip.
7. Verify: change a task status in DB, observe the test health card shows a spinner and then updates within ~30-60 seconds.

- [x] **T087** — Add persistent build terminal with process management
  - refs: D049
  - The build page terminal loses output when navigating away and does not manage the watcher process. Add persistence and process management.

Implementation:

1. Install xterm and @xterm/addon-fit packages (npm install xterm @xterm/addon-fit)

2. Create src/lib/process-manager.ts:
   - spawnDetached(command, args, logFile): spawn child_process with detached+stdio piped to logFile, save PID to /tmp/oft-processes.json, return PID
   - getProcessStatus(): read PID file, check each PID is alive (process.kill(pid, 0)), return {loop: {running, pid}, watcher: {running, pid}}
   - killProcess(name): send SIGTERM to PID, remove from PID file
   - tailLog(logFile, fromByte, callback): read from offset, watch for new data, call callback with chunks

3. Update src/app/api/build-runner/route.ts:
   - POST: use spawnDetached to run loop (writes to /tmp/oft-loop.log). Auto-start watcher first if not running. Return {pid, logFile} immediately (not SSE).
   - GET: return getProcessStatus() — both loop and watcher status
   - DELETE: killProcess for the requested process
   - Add query param ?process=watcher to start/stop watcher independently

4. Create src/app/api/build-runner/stream/route.ts:
   - GET: SSE endpoint. Read logFile query param. Use tailLog to stream from byte offset 0 (catch-up) then follow new lines. Send as SSE data events.

5. Update src/app/build/build-client.tsx:
   - Replace the terminal div with an xterm.js Terminal instance (useRef + useEffect for init)
   - On mount: GET /api/build-runner to check process status
   - If loop is running: connect to /api/build-runner/stream?logFile=/tmp/oft-loop.log for catch-up + live streaming
   - Add a process status bar above the terminal showing: Watcher (running/stopped with start/stop button) and Loop (running/stopped with start/stop button)
   - Run Next Task and Run All Eligible buttons start the loop (auto-starting watcher if needed)
   - Stop button sends DELETE
   - Use @xterm/addon-fit to auto-resize terminal to container
   - Import xterm CSS: import xterm/css/xterm.css

6. Build history sidebar can remain as-is (reads from .build-history/ files)

Verify: Start a build, navigate to Tasks page, return to Build — output is preserved and continues streaming. Stop and restart watcher independently. Process status bar shows correct states.

- [x] **T088** — Add Fix Tests button with AI chat modal
  - refs: D050
  - deps: T084
  - Add a Fix Tests button on the tests page that opens a modal with an AI-assisted chat session to fix failing tests.

Implementation:

1. Create src/app/api/fix-tests/route.ts:
   - POST: accepts { failedTests: [{file, name, failureMessage}], message?: string, sessionId?: string }
   - If no sessionId: construct a Claude Code prompt including all failed test details, spawn claude -p "..." --model claude-opus-4-6 --dangerously-skip-permissions --output-format stream-json, stream output as SSE. Generate a sessionId and include it in the first SSE event.
   - If sessionId provided with message: send follow-up to the existing Claude session using claude --resume <sessionId> -p "<message>" --output-format stream-json, stream output as SSE
   - DELETE: cancel running fix session (kill process)
   - Track active session PID in module-level variable

2. Create src/app/tests/fix-tests-modal.tsx:
   - Dialog modal, wide (sm:max-w-[800px]), tall (max-h-[80vh])
   - Terminal-style output area (black bg, monospace, auto-scroll) showing Claude streamed output with ANSI color support (reuse colorizeAnsi from build-client.tsx or extract to shared util)
   - Chat input at bottom: text input + Send button. When submitted, POST to /api/fix-tests with message + sessionId
   - On open: auto-start by collecting failed tests from results prop, POST to /api/fix-tests
   - Parse SSE stream same way as build-client.tsx (TextDecoder, line-by-line)
   - Show status indicator: Fixing... / Waiting for input / Done
   - Close button: if session running, confirm before closing. On close, send DELETE to cancel.

3. Update src/app/tests/tests-client.tsx:
   - Add fixModalOpen state
   - Add Fix Tests button next to Re-run Tests button, disabled when results.failed === 0 or isRunning
   - Pass results to FixTestsModal so it can extract failed test info
   - After modal closes, auto-trigger rerunTests() to verify the fix

Verify: With failing tests, click Fix Tests. Modal opens, Claude starts working automatically. Type a message to provide guidance. After Claude finishes, close modal — tests auto-rerun.

- [x] **T089** — Trigger test rerun when fix-tests modal status becomes done
  - refs: D051
  - When the Fix Tests modal AI session completes (status becomes done), tests should auto-rerun so results are fresh before the user closes the modal.

Fix:
1. In src/app/tests/fix-tests-modal.tsx: add an onDone callback prop to the component props interface. When the status state transitions to "done", call onDone() if provided.
2. In src/app/tests/tests-client.tsx: pass onDone={rerunTests} to the FixTestsModal component. Keep the existing rerun-on-close in onOpenChange as a fallback.

Verify: Open Fix Tests modal with failing tests, let Claude fix them. When status shows "done", check that tests are already re-running in the background. Close modal — results should already be fresh.

- [x] **T090** — Reposition status badge in fix-tests modal
  - refs: D052
  - The StatusBadge in the Fix Tests modal is positioned with ml-auto in the DialogTitle, placing it directly under the dialog close X button.

Fix:
In src/app/tests/fix-tests-modal.tsx: remove the StatusBadge from the DialogTitle flex row. Place it in its own row between the header and the terminal output area — for example, a small div with the status badge that sits above the black terminal area. Keep the same StatusBadge component and its styling, just move where it renders in the JSX.

Verify: Open Fix Tests modal. Status badge should be clearly visible and not overlapping or adjacent to the close X button.

- [x] **T091** — Add click-to-filter on test summary cards
  - refs: D053
  - Make the Total, Passed, and Failed summary cards on the tests page clickable to filter the test file results.

Fix in src/app/tests/tests-client.tsx:
1. Add filter state: const [filter, setFilter] = useState<"all" | "passed" | "failed">("all")
2. Add onClick prop to the SummaryCard component. Make it optional.
3. Wire the cards: Total onClick={() => setFilter("all")}, Passed onClick={() => setFilter("passed")}, Failed onClick={() => setFilter("failed")}. Duration card gets no onClick.
4. In SummaryCard, when onClick is provided: add cursor-pointer on hover, and accept an active boolean prop. When active, add a visual indicator like ring-2 ring-primary or a brighter border.
5. Filter the testFiles before rendering: const filteredFiles = filter === "all" ? results.testFiles : results.testFiles.filter(f => f.status === filter)
6. Use filteredFiles instead of results.testFiles in the map that renders TestFileSection components.
7. Pass active prop: Total is active when filter === "all", Passed when filter === "passed", Failed when filter === "failed".

Verify: Click Failed card — only failed test files shown. Click Passed — only passing files. Click Total — all files. Active card has visual ring/highlight.

- [x] **T092** — Add max parallel dropdown to Build page
  - refs: D054
  - Add a dropdown to the Build page to set max parallel agents for Run All Eligible. The API already supports maxParallel in the POST body (src/app/api/build-runner/route.ts lines 39-44, 68-69).

Fix in src/app/build/build-client.tsx:
1. Add state: const [maxParallel, setMaxParallel] = useState<number>(5)
2. Add a Select dropdown (import from @/components/ui/select) next to the Run All Eligible button. Options: 1 through 9. Default value: "5". Label or placeholder: something compact like the number itself.
3. Disable the dropdown when a build is running (isRunning or equivalent state).
4. When starting a build with mode "all", include maxParallel in the POST body: JSON.stringify({ mode: "all", maxParallel })
5. For mode "next" (Run Next Task), do not include maxParallel — it is irrelevant for single task runs.
6. Keep the dropdown compact — it should fit naturally next to the buttons without taking too much space.

Verify: Set max parallel to 3, click Run All Eligible. Check that the API receives maxParallel: 3. Verify the dropdown is disabled while building.

- [x] **T093** — Consolidate SSE stream into single useEffect
  - refs: D055
  - In build-client.tsx: Add streamKey state counter. Add streamKey to SSE useEffect deps [activeLog, streamKey]. In startBuild: remove duplicate stream connection (lines 252-291), replace with setStreamKey(k => k+1). Move refreshLogs() to useEffect stream-end handler.

- [x] **T094** — Move logs from /tmp to .build-history/logs/
  - refs: D056
  - deps: T093
  - paths.ts: Add logsDir(), logFilePath(service), pidFilePath() using projectPath(). process-manager.ts: Replace PID_FILE with pidFilePath(), add mkdirSync and log rotation in spawnDetached(). route.ts: Replace LOOP_LOG/WATCHER_LOG with logFilePath(), add logFiles to GET. stream/route.ts: validate via logsDir(). build-client.tsx: get paths from poll. Add .build-history/logs/.gitignore.

- [x] **T095** — Implement tail offset and jump-to-live button
  - refs: D057
  - deps: T094
  - route.ts: Add logSizes to GET using getLogFileSize(). build-client.tsx: Store logSizes from poll. SSE useEffect: startOffset = max(0, totalSize-100000). Reduce scrollback to 2000. Track isAtBottom via terminal.onScroll (use ref). Only auto-scroll if at bottom. Floating Jump to Live pill button.

- [x] **T096** — Change sort order in decisions and tasks queries
  - refs: D058
  - decisions/actions.ts:78: .order(created_at DESC) -> .order(short_id DESC). tasks/actions.ts:102: .order(short_id ASC) -> .order(short_id DESC).

- [x] **T097** — Poll build history and auto-refresh on build completion
  - refs: D059
  - build-client.tsx: Add useEffect polling fetchBuildHistory() — 10s running, 30s idle. Track prev loop.running in ref, refreshLogs() on true->false. Remove RotateCcw button and import.

- [x] **T098** — Consolidate build controls into button group
  - refs: D060
  - build-client.tsx: Add buildMode state (next|all, default all). Replace buttons with: Run Build Loop button -> startBuild(buildMode), mode Select (All Tasks/Next Task), max parallel Select (1-9, only in all mode). All disabled when running. Remove Zap import.

- [x] **T102** — Implement configurable test directories
  - refs: D064
  - Add optional test_dirs field to ProjectConfig in config.ts. Add getTestDirs() helper that resolves paths relative to project root, defaulting to [] when unset. Update test-runner.ts executeTests() to pass configured dirs to vitest. Update AGENTS.md test instructions.

- [x] **T103** — Fix test-runner to discover vitest per test directory
  - refs: D064
  - deps: T102
  - The dashboard shows 0 tests when test_dirs is configured in .oftomorrow/config.json. Root cause: test-runner.ts line 36 resolves vitest from projectRoot/node_modules/.bin/vitest, but the project root often has no node_modules when running as a submodule — vitest is installed inside each test directory's own node_modules.

Fix in src/lib/test-runner.ts:

1. Per-directory vitest execution. When getTestDirs() returns directories, iterate over each and for each:
   - Resolve vitest from <testDir>/node_modules/.bin/vitest
   - If not found, walk up to <testDir>/../node_modules/.bin/vitest (monorepo hoisting), then fall back to <projectRoot>/node_modules/.bin/vitest
   - Set cwd to the test directory so its vitest.config.ts is auto-discovered
   - Run vitest run --reporter=json (no directory arg needed since cwd + config handles it)
   - Aggregate numTotalTests, numPassedTests, numFailedTests, and testResults across all directories

2. Preserve existing behavior when test_dirs is unset/empty — fall back to resolving vitest from projectRoot and running with projectRoot as cwd (this is the working case when app-builder builds itself).

3. Surface missing vitest gracefully. If no vitest binary is found for a test directory, skip it with a console.warn rather than silently returning 0.

4. Don't ignore execFile errors entirely. The current code prefixes the error param with _ and ignores it. Instead, check if the error is ENOENT (binary not found) vs a test failure (exit code 1). Exit code 1 with JSON stdout is normal (test failures). ENOENT or other errors should log a warning.

Key files:
- src/lib/test-runner.ts — executeTests() function (lines 33-122)
- src/lib/config.ts — getTestDirs() (lines 49-56)

Verification:
- Configure test_dirs: ["plugin"] in a parent project with vitest in plugin/node_modules
- Dashboard should show the correct test count
- Removing test_dirs or pointing to a dir without vitest should still show 0 gracefully (no crash)
- When test_dirs is unset, behavior is unchanged from current working state

- [x] **T116** — Update parsers and push-sync to accept business-prefixed short_ids
  - refs: D069
  - Update three regex patterns to accept optional business prefix (2-5 uppercase letters + hyphen) before T/D numbers:
1. src/app/tasks/parse-tasks.ts: Task header extraction regex (~line 27) update pattern to match prefixed IDs like PUB-T001. Validation regex (~line 34) change `/^T\d+$/` to `/^([A-Z]+-)?T\d+$/`.
2. src/app/decisions/parse-decisions.ts: Decision heading extraction regex (~line 43) update pattern to match prefixed IDs like PUB-D001. Validation regex (~line 50) change `/^D\d+$/` to `/^([A-Z]+-)?D\d+$/`.
3. src/sync/push.ts: Log filename regex (~line 166) change `/^(T\d+)-(.+)\.md$/` to `/^((?:[A-Z]+-)?T\d+)-(.+)\.md$/`.
All existing unprefixed IDs must continue to work. Add tests for both prefixed and unprefixed ID parsing.

- [x] **T117** — Update bulk importer to pass through prefixed short_ids
  - refs: D069
  - deps: T116
  - The Bulk Add UI for tasks and decisions must accept prefixed short_ids (e.g., PUB-T001, LQ-D003) in the markdown input. The parser preview should display the prefix correctly. On import, the prefixed short_id from the markdown should be stored as-is rather than generating a new sequential number. If the markdown uses an unprefixed ID (T082), continue auto-assigning the next sequential number as before. Verify by bulk-adding a test task with a prefixed ID and confirming it appears correctly in the list.

- [x] **T118** — Update build history and logs display to handle prefixed short_ids
  - refs: D069
  - deps: T116
  - Two files still use the old unprefixed regex for reading .build-history/ log filenames and will silently skip prefixed log files like PUB-T001-some-task.md:
1. src/app/build/actions.ts (~line 77): change `/^(T\d+)-(.+)\.md$/` to `/^((?:[A-Z]{2,5}-)?T\d+)-(.+)\.md$/` so the build history sidebar displays logs for prefixed tasks.
2. src/app/api/logs/route.ts (~line 84): change `/^(T\d+)-(.+)\.md$/` to `/^((?:[A-Z]{2,5}-)?T\d+)-(.+)\.md$/` so the logs API returns prefixed task logs.
Verify by creating a test log file named PUB-T001-test.md in .build-history/ and confirming it appears in both the build history UI and the /api/logs response.

- [x] **T119** — Change default sort to updated_at DESC on Tasks and Decisions pages
  - refs: D070
  - In src/app/tasks/tasks-client.tsx: change the default sort from short_id descending to updated_at descending. The sort comparator should compare timestamps so the most recently updated tasks appear first. Keep the column header clickable for manual sort override.
In src/app/decisions/decisions-client.tsx: same change — default sort by updated_at DESC instead of short_id DESC.
This supersedes the sort logic from T114 (which implemented D058). The column headers should still allow clicking to sort by other fields.
Verify: newly added or updated tasks/decisions appear at the top of the list. Prefixed IDs (PUB-T001) intermix naturally with unprefixed IDs based on recency.

- [x] **T120** — Fix server-side sort order to use updated_at DESC in fetchTasks and fetchDecisions
  - refs: D070
  - deps: T119
  - T119 fixed the client-side sort but the server-side queries in actions.ts still order by short_id DESC. Since results are paginated server-side, the client only re-sorts the current page — meaning prefixed tasks (PUB-T001) never appear on page 1.
In src/app/tasks/actions.ts (~line 102): change `.order("short_id", { ascending: false })` to `.order("updated_at", { ascending: false })` in the main fetchTasks query.
In src/app/tasks/actions.ts (~line 464): same change for the secondary task query if it feeds the list page.
In src/app/decisions/actions.ts: find the equivalent `.order("short_id", { ascending: false })` in fetchDecisions and change to `.order("updated_at", { ascending: false })`.
Do NOT change fetchTasksForSelect or fetchDecisionsForSelect — those dropdown lists should keep short_id ASC ordering for easy lookup.
Verify: on localhost, the tasks page should show recently updated items first regardless of prefix. PUB-T001 items should intermix with T269-T271 by recency.

- [x] **T121** — Update loop.ts parseTasksMd regex to match prefixed short_ids
  - refs: D069
  - The build loop's parseTasksMd() in src/loop.ts (line 230) uses `/^- \[([ x])\] \*\*(\w+)\*\* — (.+)/` to parse tasks from tasks.md. The `\w+` capture group does not match hyphens, so prefixed IDs like `PUB-T001` are silently skipped and the loop reports "no eligible tasks."
Change `(\w+)` to `([\w-]+)` on line 230 so the regex matches both `T001` and `PUB-T001`.
Also audit the rest of loop.ts for any other places that assume unprefixed task IDs (e.g., worktree branch naming, log file creation, claimTask calls) and ensure they pass through the full prefixed ID.
Verify: run the loop with a tasks.md containing PUB-T001. It should appear in findEligibleTasks output and attempt to spawn an agent.

- [x] **T122** — Fix getNextShortId and bulkCreate to handle prefixed short_ids in the database
  - refs: D069
  - Four functions use `.slice(1)` to extract the numeric suffix from a short_id, assuming it starts with T or D followed immediately by digits. This breaks when prefixed IDs like PUB-T012 are in the database.
1. src/app/tasks/actions.ts getNextShortId() (~line 469-471): `parseInt(lastId.slice(1), 10)` on "PUB-T012" produces NaN. Fix: use `lastId.match(/T(\d+)$/)` to extract the number from the end.
2. src/app/tasks/actions.ts bulkCreateTasks() (~line 605): `parseInt((await getNextShortId()).slice(1), 10)` — same issue, inherits from getNextShortId().
3. src/app/decisions/actions.ts getNextDecisionShortId() (~line 269-271): identical `.slice(1)` bug for decision IDs. Fix with `lastId.match(/D(\d+)$/)`.
4. src/app/decisions/actions.ts bulkCreateDecisions() (~line 318): same inheritance.
Important: the `.order("short_id", { ascending: false })` query that feeds getNextShortId may return a prefixed ID as the "highest" short_id since PUB-T012 sorts after D999 but before T001 lexicographically. The query should filter to only unprefixed IDs or extract the max numeric suffix across all IDs. Safest fix: query with `.like("short_id", "T%")` for tasks and `.like("short_id", "D%")` for decisions to only consider unprefixed IDs when generating the next sequential number.
Verify: with PUB-T012 in the database, adding a new unprefixed task via Add Task or Bulk Add should produce T272 (or whatever the next number is), not TNaN.

- [x] **T123** — Add prefixed short_id test coverage to loop.test.ts and watcher.test.ts
  - refs: D069
  - deps: T121
  - Both test files only use unprefixed IDs (T001, T032, etc). Add test cases for prefixed IDs:
In loop.test.ts: add tests for parseTasksMd with PUB-T001 format, findEligibleTasks with mixed prefixed/unprefixed deps, and computeSpawnPlan with prefixed tasks.
In watcher.test.ts: add tests for parseWorktreeList with prefixed branch names like task/pub-t001, and taskId extraction producing PUB-T001.
Ensure all existing tests still pass alongside the new ones.

- [x] **T124** — Implement bulk-add auto-numbering with prefix preservation

- [ ] **T125** — Fix LIKE pattern in getNextShortId to exclude prefixed IDs starting with T or D
  - In tasks/actions.ts getNextShortId() and decisions/actions.ts getNextDecisionShortId(), the unprefixed LIKE pattern T% (or D%) also matches prefixed IDs whose prefix starts with T or D (e.g. TR-T001). Add a NOT LIKE '%-%.' filter or equivalent to exclude prefixed IDs from the unprefixed count. This could cause number skipping in production.

- [ ] **T126** — Fix bare heading error messages showing empty identifier in bulk create
  - In tasks/actions.ts bulkCreateTasks lines 649 and 720, and decisions/actions.ts bulkCreateDecisions line 374, error messages use task.short_id which is empty string for bare headings. Use task.short_id || task.title as the identifier instead, matching what the decisions version already does at line 337.

- [ ] **T127** — Fix decision parser guard regex to catch ID-only headings without trailing text
  - In parse-decisions.ts line 81, the guard regex /^(?:[A-Z]+-)?D\d+\s/ requires whitespace after the ID, so ### D001 (no em-dash) slips through and becomes a bare decision with statement D001. Change to /^(?:[A-Z]+-)?D\d+(\s|$)/ to match the task parser behavior at parse-tasks.ts line 57.

---

## Phase 0 — Setup & Configuration

- [x] **T001** — Configure Supabase MCP server in Claude Code
  - refs: D001, D002, D016
  - Add Supabase MCP server to Claude Code MCP config. Authenticate via browser OAuth. Create .oftomorrow/config.json with company_id, project_id, supabase url, publishable_key, and secret_key. Verify MCP connection by running list_tables.

- [x] **T002** — Apply migration: entity_templates table
  - refs: D003, D004, D005
  - deps: T001
  - CREATE TABLE entity_templates per Systems Framework schema. Columns: id TEXT PK, company_id, name, slug, description, attribute_schema JSONB, input_schema JSONB, output_schema JSONB, lifecycle_states JSONB, icon, color, config JSONB, requires_prediction BOOLEAN, has_guardrails BOOLEAN, created_at, updated_at. UNIQUE(company_id, slug). RLS with company_id policies.

- [x] **T003** — Apply migration: entities table
  - refs: D003, D005
  - deps: T002
  - CREATE TABLE entities per Systems Framework schema. Columns: id TEXT PK, company_id, template_id FK, name, short_id, status, attributes JSONB, input_data JSONB, output_data JSONB, hypothesis, prediction JSONB, result JSONB, delta JSONB, decision, adjusted_variable, guardrail_metrics JSONB, assignee_type, assignee_id, version INTEGER, parent_id self-FK, stock_observations JSONB, created_at, updated_at, created_by. Indexes on company_id, template_id, status, short_id, parent_id. GIN index on attributes. RLS.

- [x] **T004** — Apply migration: edge_templates table
  - refs: D003, D006
  - deps: T001
  - CREATE TABLE edge_templates per Systems Framework schema. Columns: id TEXT PK, company_id, name, slug, description, source_template_ids JSONB, target_template_ids JSONB, attribute_schema JSONB, edge_behavior TEXT, trigger_config JSONB, max_outgoing, max_incoming, config JSONB, created_at, updated_at. UNIQUE(company_id, slug). RLS.

- [x] **T005** — Apply migration: edges table
  - refs: D003, D006
  - deps: T003, T004
  - CREATE TABLE edges per Systems Framework schema. Columns: id TEXT PK, company_id, template_id FK, source_id FK, target_id FK, attributes JSONB, status, sort_order INTEGER, created_at, updated_at. UNIQUE(template_id, source_id, target_id). Indexes on source_id, target_id, template_id, company_id. RLS.

- [x] **T006** — Apply migration: process_templates table
  - refs: D003, D008
  - deps: T002, T004
  - CREATE TABLE process_templates per Systems Framework schema. Columns: id TEXT PK, company_id, name, slug, description, purpose TEXT, steps JSONB, feedback_loops JSONB, required_certifications JSONB, default_guardrails JSONB, is_sop BOOLEAN, sop_confidence NUMERIC, version INTEGER, parent_id self-FK, performance JSONB, config JSONB, created_at, updated_at. UNIQUE(company_id, slug, version). RLS.

- [x] **T007** — Apply migration: processes table
  - refs: D003, D008
  - deps: T006, T003
  - CREATE TABLE processes per Systems Framework schema. Columns: id TEXT PK, company_id, template_id FK, template_version INTEGER, name, current_step_id, step_state JSONB, status, completion_pct NUMERIC, handoff_notes, hypothesis, prediction JSONB, result JSONB, delta JSONB, decision, parent_entity_id FK, created_at, updated_at, started_at, completed_at. Indexes on company_id, template_id, status, parent_entity_id. RLS.

- [x] **T008** — Apply migration: stocks_and_flows table
  - refs: D003, D011
  - deps: T003
  - CREATE TABLE stocks_and_flows per Systems Framework schema. Columns: id TEXT PK, company_id, entity_id FK, stock_name, level NUMERIC, unit, flows JSONB, period_start TIMESTAMPTZ, period_end TIMESTAMPTZ, source_type, source_ref, created_at. Indexes on (entity_id, stock_name, created_at DESC), (company_id, created_at DESC), (period_start, period_end). RLS.

- [x] **T009** — Apply migration: feedback_loop_templates table
  - refs: D003, D010
  - deps: T002
  - CREATE TABLE feedback_loop_templates per Systems Framework schema. Columns: id TEXT PK, company_id, name, slug, description, loop_type TEXT, observation JSONB, evaluation_criteria TEXT, available_actions JSONB, data_to_include JSONB, min_confidence NUMERIC, is_active BOOLEAN, version INTEGER, parent_id self-FK, config JSONB, created_at, updated_at. UNIQUE(company_id, slug, version). RLS.

- [x] **T010** — Enable pgvector and add embedding column to entities
  - refs: D029
  - deps: T003
  - CREATE EXTENSION IF NOT EXISTS vector; ALTER TABLE entities ADD COLUMN embedding vector(1536); CREATE INDEX idx_entities_embedding ON entities USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100). Nullable. Verify with test INSERT and cosine similarity query.

- [x] **T011** — Add entity_history table and trigger
  - refs: D031
  - deps: T003
  - CREATE TABLE entity_history (id TEXT PK, entity_id FK, company_id, old_status, new_status, attribute_diff JSONB, changed_by, changed_at TIMESTAMPTZ DEFAULT NOW()). Index on (entity_id, changed_at DESC). RLS. Trigger: on UPDATE of entities, if status or attributes changed, insert history record. On DELETE, insert with old values. Skip timestamp-only changes.

- [x] **T012** — Create Supabase Storage bucket for large payloads
  - refs: D030
  - deps: T001
  - Create 'entity-files' bucket in Supabase Storage. RLS scoped by company_id in path: entity-files/{company_id}/{entity_id}/{filename}. Max 50MB.

---

## Phase 1 — Seed Data

- [x] **T013** — Seed entity_templates: all 14 default types
  - refs: D005, D025
  - deps: T002
  - INSERT entity_templates for: business, experiment, task, decision, worker, certification, contact, project, metric, tool, alert, improvement_suggestion, loop_evaluation, note. Define attribute_schema, input/output schemas, lifecycle_states, requires_prediction, has_guardrails per Systems Framework Section 9.

- [x] **T014** — Seed edge_templates: all 15 default types
  - refs: D006, D025
  - deps: T004, T013
  - INSERT edge_templates for: contains, depends_on, serves, constrains, assigned_to, holds_certification, requires_certification, associated_with, measures, improved_from, triggers, used_by, proposes_improvement_to, evaluated_by, annotates. Define source/target constraints, attribute_schema, edge_behavior per Systems Framework Section 9.

- [x] **T015** — Seed process_templates: all 7 default workflows
  - refs: D008, D025
  - deps: T013, T014
  - INSERT: learning_loop (is_sop=true), software_build, business_validation, worker_onboarding, customer_interview, ad_experiment, certification_flow. Define purpose, steps with LLM routing, feedback_loops per Systems Framework Sections 6 and 8.

- [x] **T016** — Seed feedback_loop_templates: all 5 default loops
  - refs: D010, D025
  - deps: T013
  - INSERT: learning_loop (balancing), worker_skill_progression (reinforcing), dynamic_pricing (balancing), pipeline_regulation (balancing), business_compounding (reinforcing). Define observation, evaluation_criteria, available_actions, data_to_include per Systems Framework Section 7.

- [x] **T017** — Seed entities: Of Tomorrow company + platform business + app-builder project
  - refs: D016, D018
  - deps: T003, T013
  - INSERT foundational entities. Create contains edges.

- [x] **T018** — Seed entities: all decisions D001-D032 as decision-type entities
  - refs: D005, D026
  - deps: T017
  - INSERT each decision with short_id, attributes (statement, rationale, success_criteria), status = 'active'. Create contains and constrains edges.

- [x] **T019** — Seed entities: all tasks T001-T047 as task-type entities
  - refs: D005, D027
  - deps: T018
  - INSERT each task with short_id, attributes (instructions, priority), status = 'pending'. Create contains, depends_on, and serves edges.

---

## Phase 2 — Core Libraries

- [x] **T020** — Initialize Next.js 15 project with TypeScript + Tailwind + shadcn/ui
  - refs: D017, D032
  - deps: T001
  - create-next-app with app router + TypeScript + Tailwind. Add shadcn/ui, vitest, tsx, @supabase/supabase-js, ulid, ajv. Configure dark theme as default in Tailwind config and layout.

- [x] **T021** — Create config reader (src/lib/config.ts)
  - refs: D001
  - deps: T020

- [x] **T022** — Create ULID helper (src/lib/ulid.ts)
  - refs: D002
  - deps: T020

- [x] **T023** — Create path resolution module (src/lib/paths.ts)
  - refs: D021
  - deps: T020
  - Centralized resolveProjectRoot() with PROJECT_ROOT env support. Export path helpers. Tests.

- [x] **T024** — Create Supabase client with entity/edge helpers (src/lib/supabase.ts)
  - refs: D001, D003, D005, D006
  - deps: T021, T022
  - Typed client. Entity CRUD. Edge CRUD. Process helpers. All auto-scope by company_id. Tests.

- [x] **T025** — Create embedding helper (src/lib/embeddings.ts)
  - refs: D029
  - deps: T024
  - generateEmbedding(text). upsertEntityEmbedding(entityId). semanticSearch(query, options?). findSimilarEntities(entityId, limit?). Tests.

- [x] **T026** — Create JSON Schema validator (src/lib/schema-validator.ts)
  - refs: D004, D020
  - deps: T020
  - validateAttributes(schema, data). validateInputOutput(inputSchema, data). Primitive type enforcement. Tests.

- [x] **T027** — Create file storage helper (src/lib/file-storage.ts)
  - refs: D030
  - deps: T024
  - uploadEntityFile(entityId, file, filename). isLargePayload(data). storeInputOutput(entityId, field, data) — auto-routes inline vs file storage. Markdown for large text. Tests.

- [x] **T028** — Create prediction enforcement middleware (src/lib/prediction-guard.ts)
  - refs: D007
  - deps: T024
  - canTransitionStatus(entity, newStatus). Checks requires_prediction + is_executing. Prediction immutability. Tests.

---

## Phase 3 — Sync System

- [x] **T029** — Build pull-sync (src/sync/pull.ts)
  - refs: D024, D023
  - deps: T024
  - Pull task and decision entities via contains edges. Generate tasks.md and decisions.md. Create .build-history/. Maintain id-map.json. Standalone: npx tsx src/sync/pull.ts.

- [x] **T030** — Build push-sync (src/sync/push.ts)
  - refs: D024, D023, D029
  - deps: T024, T025, T029
  - Read .build-history/. Parse results. Update entity status. Call upsertEntityEmbedding() on changes. Drift detection + mutex. Standalone: npx tsx src/sync/push.ts. Tests.

- [x] **T031** — Build TypeScript loop runner (src/loop.ts)
  - refs: D022
  - deps: T029, T030
  - Pull-sync → find eligible → claim → create worktree → spawn Claude Code (fire-and-forget). MAX_PARALLEL, --max-tasks, --max-iterations.

- [x] **T032** — Build filesystem watcher (src/watcher.ts)
  - refs: D022, D023
  - deps: T030, T031
  - Poll worktrees every 30s. Success: commit + merge + push-sync + pull-sync + commit sync state + cleanup. Failed: commit + update status. LLM merge conflict resolution. Post-sync commit.

---

## Phase 4 — Web UI Foundation

- [x] **T033** — Build app layout with sidebar navigation
  - refs: D017, D032
  - deps: T020
  - Dark theme default. Sidebar: Dashboard, Entities, Processes, Graph, Logs, Chat, Settings. Collapsible on mobile. Active route highlighting.

- [x] **T034** — Build Settings page
  - refs: D001, D021
  - deps: T024, T033
  - Supabase connection testing, company/project selection, PROJECT_ROOT config, project initialization, sync health.

- [x] **T035** — Build entity list page
  - refs: D005, D017
  - deps: T024, T033
  - Generic list for any template type. Filter by status and template. Sort. Real-time subscription. Click row → detail.

- [x] **T036** — Build entity detail page
  - refs: D005, D007, D017, D030
  - deps: T035, T026, T027
  - Dynamic attribute rendering from template schema. File download for large payloads. Entity history timeline. Learning loop fields. Connected edges grouped by type. Note creation (note entity + annotates edge). Prediction guard on status transitions.

- [x] **T037** — Build entity creation forms with dynamic schema rendering
  - refs: D005, D004, D020, D030
  - deps: T036, T026, T027
  - Dynamic form from template attribute_schema. Primitive type → input mapping (string→text, number→number, boolean→checkbox, date→datepicker, url→url, file types→upload). Nested objects/arrays with expandable sections. Auto-assign next short_id. Bulk creation via markdown textarea. Same forms used for process step input collection from humans.

- [x] **T038** — Build process list and detail pages
  - refs: D008, D017
  - deps: T024, T033
  - Process list: template name, status, current step, completion %. Detail: step-by-step view with entity links, routing decisions with LLM reasoning. Actions: pause, resume, hand off.

- [x] **T039** — Build dashboard page
  - refs: D017, D019
  - deps: T035, T038
  - Summary cards by entity type. Prediction accuracy trend. Active experiments by scale. Stocks overview. Recent build activity. Sync status with manual sync button. Semantic search bar.

- [x] **T040** — Build dev chat interface
  - refs: D009, D017
  - deps: T024, T025, T033
  - Chat with persistent sessions. Project context (decisions, tasks, recent changes). Semantic search integration. Entity/edge creation via function calling.

- [x] **T041** — Build build runner page
  - refs: D022, D017
  - deps: T031, T033
  - Run Next Task / Run All Eligible buttons. Spawn loop.ts via API route. Stream stdout/stderr via SSE. Terminal display with ANSI colors. Persist output. Push-sync on completion.

- [x] **T042** — Build logs viewer page
  - refs: D017
  - deps: T024, T033
  - Task entities with log data. Expandable attempt history. Color-coded result badges. Real-time subscription.

---

## Phase 5 — Graph & System Visualization

- [x] **T043** — Build graph visualization page
  - refs: D006
  - deps: T024, T033
  - Interactive graph: entities as nodes (colored by template, sized by connections), edges styled by behavior. Filter, zoom, pan, search. Click through to detail.

- [x] **T044** — Build stocks and flows dashboard
  - refs: D011
  - deps: T024, T033
  - Stock levels as cards with sparklines. Flows breakdown by period. Normal range highlighting. Notes. Time-series drill-down.

- [x] **T045** — Build feedback loop monitoring page
  - refs: D010
  - deps: T024, T033
  - Active loops with evaluations, action distribution, confidence trends. LLM reasoning display. Declining confidence flags.

---

## Phase 6 — Advanced Features

- [x] **T046** — Build process template editor
  - refs: D008, D013
  - deps: T038, T043
  - Visual drag-and-drop step editor. Entity template selection per step. Static and LLM routing config. I/O schema compatibility. Version management: fork, compare, promote to SOP.

- [x] **T047** — Build entity template editor
  - refs: D004, D005
  - deps: T037
  - JSON Schema visual builder for attribute/input/output schemas. Primitive type dropdown. Lifecycle state editor. Form preview.

- [x] **T048** — LLM-based merge conflict resolution in watcher
  - refs: D022
  - deps: T032
  - Replace the naive theirs-wins conflict resolution in watcher.ts with LLM-based resolution using Claude Code. Reference the old app-builder implementation at ../app-builder/src/watcher.ts. Key steps: (1) Detect conflicts via git status --porcelain (UU/AA/DD/DU/UD markers). (2) Read full conflicted file contents with conflict markers. (3) Read the task log file for context on what the branch was doing. (4) Spawn claude with -p prompt explaining both sides of each conflict, the task context, and instructions to edit files only (no git commands). Use --max-turns 10 and --dangerously-skip-permissions. (5) Validate resolution: check no conflict markers remain, run tsc --noEmit. (6) If valid, git add -A and commit. (7) If invalid, git merge --abort and leave worktree intact for manual resolution. (8) Create safety branch pre-resolve-{taskId} before attempting, delete on success. (9) Controllable via WATCHER_AUTO_RESOLVE env var (default true). Export parseConflictedFiles and isAutoResolveEnabled for testing.

- [x] **T049** — Fix path resolution for submodule install
  - refs: D021
  - deps: T023, T021
  - The old app-builder iterated 3 times on this (T058, T068, T080). Fix resolveProjectRoot() in paths.ts to walk up the directory tree and find the outermost .oftomorrow/config.json. This is critical for submodule installs where cwd is /dev but config is in parent. Remove the duplicate resolveProjectRoot() in config.ts — import from paths.ts instead. Add devToolRoot() helper (always cwd) distinct from projectPath() (outermost config ancestor). Update the build API route (T041) to use devToolRoot for locating loop.ts. Reference old app-builder src/lib/paths.ts for the battle-tested implementation. Add tests including macOS /var → /private/var realpathSync edge case.

- [x] **T050** — Harden Supabase client with company_id scoping
  - refs: D016
  - deps: T024
  - Fix security gaps in src/lib/supabase.ts. (1) Add company_id scoping to getEntity(), deleteEntity(), updateEntity(), deleteEdge() — all currently filter only by id, bypassing tenant isolation. (2) Add a comment/guard warning that this module uses the service role key (secret_key) and must NEVER be imported from client components. Consider splitting into supabase-server.ts (service role for sync/CLI) and supabase-client.ts (publishable key for browser). (3) Add .neq(status, newStatus) guard to status update queries to prevent duplicate trigger fires.

- [x] **T051** — Add retry logic with exponential backoff for Supabase calls
  - refs: D001
  - deps: T024
  - Create src/lib/retry.ts with withRetry() wrapper. Exponential backoff (100ms base, 3 retries). Only retry on network errors (ECONNREFUSED, ECONNRESET, ETIMEDOUT, ENOTFOUND, EAI_AGAIN, fetch failed), not application errors. Wrap all Supabase calls in pull-sync and push-sync with withRetry(). Reference old app-builder src/lib/retry.ts for the proven implementation. Export for testing, add unit tests.

- [x] **T052** — Add loop safety: max-attempts, task claiming, push-sync mutex
  - refs: D022
  - deps: T031, T030
  - Three related safety improvements for the loop/sync system: (1) Max-attempts enforcement in loop.ts — before spawning, count attempts in the task log file. If >= MAX_ATTEMPTS (default 3), auto-fail the task in DB and skip. (2) Task claiming with optimistic locking — add claimTask() to supabase.ts that sets status=in_progress with a .neq(status, in_progress) guard, preventing double-claiming. Check claim succeeded before creating worktree. (3) Push-sync mutex — add in-memory lock to prevent concurrent push-sync runs. If locked, skip and log. Reference old app-builder for all three patterns.

- [x] **T053** — Harden watcher with battle-tested patterns from old app-builder
  - refs: D022
  - deps: T032, T048
  - Port proven watcher improvements from old app-builder: (1) Use git worktree list --porcelain instead of readdirSync for worktree discovery — authoritative source with branch info. (2) Add MERGE_HEAD guard — check for .git/MERGE_HEAD at start of each poll, skip pass if present. (3) Add stale code detection — snapshot mtimes of watcher.ts, push.ts, pull.ts, supabase.ts at startup, warn with ANSI banner if they change. (4) Replace git add -A with explicit file staging to avoid committing unwanted files. (5) Add git worktree prune after cleanup. (6) Add SIGTERM wait before worktree removal in loop.ts SIGINT handler — give child process time to exit.

- [x] **T054** — DRY cleanup: deduplicate functions, exclude worktree tests, add pull-sync tests
  - deps: T032, T029, T030
  - Code quality cleanup: (1) Extract shared parseResult() into src/lib/log-parser.ts — currently duplicated in watcher.ts and push.ts. Both should import from shared module. (2) Remove duplicate resolveProjectRoot() from config.ts (covered by T049 but list here for tracking). (3) Add exclude pattern for worktrees/ to vitest.config.ts — currently runs tests from active worktrees doubling the count. (4) Add pull-sync tests — this is the most critical sync file with zero coverage. Test task/decision markdown generation, id-map output, edge case handling. (5) Remove hardcoded phase ranges in pull-sync groupByPhase. (6) Remove worktree path from agent spawn prompt — agent already has cwd set, absolute path causes confusion.

- [x] **T055** — Fix worktree environment: config.json, node_modules, npm install
  - deps: T031, T032
  - Worktrees created by loop.ts lack .oftomorrow/config.json and node_modules, causing test failures and build errors in agents. Fix: (1) After creating worktree, symlink .oftomorrow/config.json from parent project root into the worktree. (2) After creating worktree, run npm install (or symlink node_modules) so dependencies like @xyflow/react are available. (3) Consider symlinking rather than copying to keep worktrees lightweight. Test that agents can run npm test and npm run build in worktrees without errors.

- [x] **T056** — Add pagination to pull-sync Supabase queries
  - refs: D001
  - deps: T029
  - Supabase returns max 1000 rows by default. Pull-sync queries for tasks, decisions, and edges have no .limit() or pagination. If a company exceeds 1000 of any type, data is silently truncated. Add pagination loop to all pull-sync queries — fetch in batches of 1000 using .range(from, to) until no more rows returned. Also applies to push-sync entity lookups and any other unbounded queries in supabase.ts helpers.

- [x] **T057** — Scope pull-sync by project_id via contains edges
  - refs: D035
  - deps: T029
  - Pull-sync currently fetches ALL tasks/decisions by company_id with no project scoping. Fix: (1) Read project_id from config.json. (2) Look up the project entity by ID. (3) Fetch contains edges from the project entity. (4) Only include task/decision entities that are targets of those contains edges. (5) Similarly scope dependency, serves, and constrains edge queries to entities within the project. This is required before two projects (app-builder + platform) can coexist in the same company without their tasks/decisions merging into one tasks.md.

- [x] **T058** — Create project_entities and project_edges Postgres views
  - refs: D036, D035
  - Apply migration to create two views: (1) project_entities — joins entities through contains edges from project-type entities, adding a project_id column. (2) project_edges — includes edges where both source and target belong to the same project, adding project_id. Handle entities that belong to multiple projects (one row per project). Verify views return correct counts for app-builder vs platform. Templates remain unscoped (company-wide).

- [x] **T059** — Update Supabase helpers and UI server actions to use project-scoped views
  - refs: D036
  - deps: T058
  - Update src/lib/supabase.ts helpers (listEntities, getEdgesForEntity, listAllEdges) to query from project_entities/project_edges views with .eq(project_id, config.project_id). Update all server actions in src/app/ that query entities or edges directly: dashboard/actions.ts, entities/actions.ts, entities/[id]/actions.ts, graph/actions.ts, processes/actions.ts, stocks/actions.ts, feedback-loops/actions.ts, entities/new/actions.ts. Update real-time subscriptions to include project scoping. Verify all pages show only current project data.

- [x] **T060** — Enable Supabase real-time publication for core tables
  - refs: D037

---

## Phase 7 — UI Redesign

- [x] **T061** — Extract shared UI components
  - Extract duplicated StatusBadge, formatDateTime, formatRelativeTime from dashboard-client.tsx, entities-client.tsx, logs-client.tsx into shared files: src/components/status-badge.tsx and src/lib/format-utils.ts. Update all existing files to import from the shared location. Verify no duplicate definitions remain. Run npm run build and npm test to confirm.

- [x] **T062** — Create tasks list page
  - deps: T061
  - Create /tasks route with 3 files: src/app/tasks/page.tsx (server component), src/app/tasks/actions.ts (server actions), src/app/tasks/tasks-client.tsx (client component). Actions: fetchTasks() queries project_entities where template_id=tmpl_task, batch-fetches etmpl_depends_on edges, resolves deps into {short_id, name, status}[]. Extract priority, phase, phase_name from entity.attributes. Client: table with columns ID, Title, Status, Priority, Phase, Deps (as badges), Updated. Add status and phase filter dropdowns. Real-time Supabase subscription on entities table. Click row navigates to /tasks/[id]. Follow pattern from src/app/logs/actions.ts which already uses TASK_TEMPLATE_ID. Use shared StatusBadge from T061.

- [x] **T063** — Create task detail page
  - deps: T062
  - Create /tasks/[id] route with 3 files: src/app/tasks/[id]/page.tsx, src/app/tasks/[id]/actions.ts, src/app/tasks/[id]/task-detail-client.tsx. Server actions: fetchTaskDetail(id) gets entity + edges, resolves etmpl_depends_on edges into dep task entities, resolves etmpl_constrains edges into decision entities (source=decision, target=task per pull.ts:201-212), fetches build logs from /api/logs endpoint. Display: header with short_id + name + status badge, instructions card (from attributes.instructions), dependencies card (linked to /tasks/[depId]), decision references card (linked to /decisions/[decId]), build log history showing attempts with approach/result, notes section. Real-time subscription. Use shared components from T061.

- [x] **T064** — Create decisions list page
  - deps: T061
  - Create /decisions route with 3 files: src/app/decisions/page.tsx, src/app/decisions/actions.ts, src/app/decisions/decisions-client.tsx. Actions: fetchDecisions() queries project_entities where template_id=tmpl_decision, extracts statement and rationale from entity.attributes. Client: table with columns ID, Statement (from attributes.statement or entity.name), Status, Feedback count. Status filter dropdown (active, challenged, revised, killed, ab_testing). Real-time Supabase subscription. Click row navigates to /decisions/[id]. Use shared StatusBadge from T061.

- [x] **T065** — Create decision detail page
  - deps: T064
  - Create /decisions/[id] route with 3 files: src/app/decisions/[id]/page.tsx, src/app/decisions/[id]/actions.ts, src/app/decisions/[id]/decision-detail-client.tsx. Actions: fetchDecisionDetail(id) gets entity + edges, resolves etmpl_constrains edges to find constrained tasks (this decision is source, tasks are targets). Display: header with short_id + statement + status badge, rationale card, success criteria card, constrained tasks card (linked to /tasks/[id]), feedback section, challenge/revise action buttons. Real-time subscription. Use shared components from T061.

- [x] **T066** — Restructure sidebar and remove generic pages
  - refs: D038
  - deps: T062, T064
  - Modify src/components/app-sidebar.tsx to have two nav groups: Project (Dashboard, Tasks, Decisions, Build, Logs) and Tools (Graph, Chat, Settings). Remove all other nav items. Then DELETE all generic pages that no longer have nav entries: src/app/entities/ (entire directory), src/app/processes/ (entire directory), src/app/process-templates/ (entire directory), src/app/entity-templates/ (entire directory), src/app/stocks/ (entire directory), src/app/feedback-loops/ (entire directory). Remove any imports or references to deleted pages from other files. Run npm run build to verify no broken imports. Per D038: no dead code, if it is not in the nav, delete it.

- [x] **T067** — Redesign dashboard for task-focused workflow
  - deps: T062, T064
  - Modify src/app/dashboard/actions.ts and src/app/dashboard/dashboard-client.tsx. New dashboard layout: (1) Summary cards row - Total Tasks, In Progress, Failed, Completed, Completion percentage, Test Health indicator. (2) Two-column section - left: Recent Activity showing last 8 task log entries with result badge, task short_id, approach text, cost; right: Decisions Needing Attention showing challenged or ab_testing decisions. (3) Quick Actions row - Start Build, View Tasks, View Decisions, View Logs buttons. Remove all generic content: entity counts by template, stocks overview, active processes table, experiments status. Fetch task data by filtering entities with template_id=tmpl_task. Reference old app-builder dashboard at ../app-builder/src/components/dashboard.tsx for layout patterns.

- [x] **T068** — Add test health API endpoint
  - Create src/app/api/test-health/route.ts. This API route runs npx vitest run --reporter=json in the parent project directory (resolve via config projectRoot or ../), parses the JSON output, and returns {total, passed, failed, duration}. Handle errors gracefully (vitest not installed, no tests found, test runner crash). The dashboard summary card will call this endpoint to show test health. Reference implementation at ../app-builder/src/app/(dashboard)/api/test-health/route.ts.

- [x] **T069** — Wire cross-links between tasks and decisions
  - deps: T063, T065
  - In task-detail-client.tsx: decision reference short_ids should be clickable links navigating to /decisions/[id]. In decision-detail-client.tsx: constrained task short_ids should be clickable links navigating to /tasks/[id]. Verify bidirectional navigation works: click a decision ref from task detail, then click a constrained task from that decision detail, should return to the original task. Use Next.js Link component for client-side navigation.

---

## Phase 8 — UI/UX Improvements

- [x] **T070** — Rename project to App Builder and update sidebar header
  - refs: D040
  - Update the project entity name from Dev Of Tomorrow to App Builder in the database. Update app-sidebar.tsx: change header from Of Tomorrow / Platform to App Builder Of Tomorrow with subtitle showing the project name fetched from settings/config (not hardcoded). Remove the Project and Tools section group labels from sidebar — the nav list is short enough without grouping.

- [x] **T071** — Rename .logs/ to .build-history/ and update all references
  - refs: D041
  - Fully replace the logs concept with build history. Rename the .logs/ directory to .build-history/ on disk. Rename functions: logsDir() to buildHistoryDir(), logPath() to buildHistoryPath() in src/lib/paths.ts. Find and update ALL references to .logs/ across the entire codebase — there are 19+ references across 9 files including: src/lib/paths.ts and paths.test.ts, src/watcher.ts (6 refs including hardcoded git add .logs/ commands), src/watcher.test.ts (3 refs in test data/assertions), src/sync/push.ts, src/sync/pull.ts, src/loop.ts (including the agent spawn prompt at line 368 that tells agents to create files in .logs/), src/app/settings/settings-client.tsx (UI label), and AGENTS.md (3 refs in docs). Update file naming pattern from .logs/T{number}-{slug}.md to .build-history/T{number}-{slug}.md. Run npm test and npm run build to verify no broken references.

- [x] **T072** — Remove Graph, Chat, and Logs pages and update nav
  - refs: D042, D038
  - deps: T071
  - Delete src/app/graph/ (entire directory), src/app/chat/ (entire directory), src/app/logs/ (entire directory — the page route only). Preserve any API routes under src/app/api/ that serve build history data (e.g., src/app/api/logs/) — these are consumed by the dashboard and task detail views. Remove Graph, Chat, and Logs nav items from app-sidebar.tsx. Move Settings to appear after Build in the sidebar nav. Remove any imports or references to deleted pages. Uninstall @xyflow/react and related graph dependencies if no longer used elsewhere. Run npm run build to verify no broken imports.

- [x] **T073** — Replace task and decision detail pages with modals
  - refs: D039
  - deps: T062, T064
  - Convert task detail (currently /tasks/[id]) into a modal component rendered on the /tasks list page. Trigger: clicking a row opens the modal with that task detail content (instructions, dependencies, decision references, build history). Convert decision detail (currently /decisions/[id]) into a modal component rendered on the /decisions list page. Same trigger pattern. Both modals: dismiss with Escape key or clicking outside, render cross-links as buttons that swap modal content (clicking a decision ref from a task modal opens that decision detail in the same modal, with back navigation within the modal). Delete src/app/tasks/[id]/ and src/app/decisions/[id]/ route directories. Update any internal links that pointed to /tasks/[id] or /decisions/[id] to use the modal trigger instead.

- [x] **T074** — Dashboard: six-card row, clickable cards, sync status, remove quick actions
  - refs: D040
  - deps: T070, T072
  - Reflow the six dashboard stat cards (Total Tasks, In Progress, Failed, Completed, Completion %, Test Health) into a single row on desktop. Each card is clickable: Total/In Progress/Failed/Completed link to /tasks pre-filtered by status, Completion stays on dashboard, Test Health links to /tests. Add a sync status indicator in the upper-right header area with a cloud icon — shows last sync time, green when healthy/red when stale. Create a server action or API route that triggers pullSync() so clicking the sync indicator refreshes from DB. Remove the Quick Actions section entirely. Update Decisions Needing Attention to show challenged and ab_testing decisions, plus decisions with zero constrained tasks that are older than 24 hours (to avoid flagging newly-created decisions).

- [x] **T075** — Tasks page: fix sort order, add task creation modals
  - refs: D027, D043
  - deps: T073
  - Fix the task list table sort order to start at T001 and sort ascending by short_id numeric value (not string sort — T002 before T010). Add two buttons in the upper-right area: Add Task opens a modal form with fields for title, instructions, phase, priority, dependencies (multi-select from existing tasks), decision references (multi-select from existing decisions). Bulk Add opens a modal with a textarea accepting the tasks.md markdown format (checkbox + bold short_id + title, indented refs/deps/instructions). On textarea change, parse the markdown, display a validation preview showing parsed tasks with any errors highlighted (missing fields, invalid refs, duplicate IDs). Require confirm button click to save. On save, create task entities in database with contains edges from project, depends_on edges, serves/constrains edges.

- [x] **T076** — Decisions page: add columns, add decision creation modals
  - refs: D026, D043
  - deps: T073
  - Add two columns to the decisions list table: Status (with colored badge) and Tasks (count of constrained tasks, clickable to filter). Add two buttons in the upper-right area: Add Decision opens a modal form with fields for statement, rationale, success_criteria, status. Bulk Add opens a modal with a textarea accepting the decisions.md markdown format (### short_id — statement, **Rationale:** text). On textarea change, parse the markdown, display a validation preview showing parsed decisions with any errors highlighted. Require confirm button click to save. On save, create decision entities in database with contains edges from project.

- [x] **T077** — Build page: replace unused build runs with task-level build history
  - refs: D041
  - deps: T071, T072
  - Remove the unused BuildRun concept from the Build page — delete createBuildRun, updateBuildRun, listBuildRuns from build actions and remove the Build History sidebar that shows No build runs yet. Replace with a build history panel showing task-level build history from .build-history/ directory, sourced from the old Logs page content. Show all tasks with build history sorted by most recent timestamp. Each entry: task short_id + title, attempt count, last result badge (Success/Failed), timestamp. Expandable to show full attempt logs with approach, what was done, and result. Add status filter dropdown (matching the old Logs page filter). The Build page becomes the single location for both running builds and viewing build history.

- [x] **T078** — Create Tests page
  - refs: D044
  - deps: T068, T072
  - Create /tests route with page.tsx, actions.ts, tests-client.tsx. Add Tests nav item to sidebar (after Build, before Settings). Server action calls /api/test-health endpoint. Client displays: summary bar (total, passed, failed, duration), test results grouped by file with collapsible sections, each test showing name, pass/fail icon, duration in ms. Add Re-run Tests button that re-calls the API (bypassing the 5-minute cache — add a cache-bust param or force-refresh option to the API). Show loading state while tests run (can take up to 120s). Color-code: green header for all-pass files, red for files with failures.

- [x] **T079** — Settings: color-code health indicators, consolidate layout
  - refs: D032
  - deps: T071
  - Add green color to Valid, Healthy, and Found badges in settings (green background/text for positive status). Add red treatment for invalid/unhealthy/not-found states. Move the three file-found indicators (tasks.md, decisions.md, .build-history/) into a single horizontal row instead of stacked layout. Add a loading spinner and success/error feedback to the Test Connection button — currently no visual response after clicking.

- [x] **T080** — Polish: hover states, dependency tooltips, markdown rendering
  - deps: T073, T075, T076, T077
  - Add visible hover states to all clickable table rows in Tasks, Decisions, and Build History (subtle background highlight + pointer cursor). Add tooltips to dependency badge chips on the Tasks list — hover shows the dependency task title without needing to click through. Render markdown properly in build history content across all views (task modals, build history panel) — currently raw asterisks show instead of bold text. Use a lightweight markdown renderer (e.g., react-markdown or a simple regex-based formatter for bold/lists only).

- [x] **T081** — Verify navigation, modals, and responsive behavior
  - deps: T074, T075, T076, T077, T078, T079, T080
  - End-to-end verification: (1) All dashboard cards link to correct pages with correct filters. (2) Task and decision modals open/close with Escape, cross-links work within modals (task to decision to task navigation). (3) Sync status indicator shows correct state and refreshes on click. (4) Add Task/Decision and Bulk Add modals parse, validate, and save correctly. (5) Build History panel shows accurate data from .build-history/ directory. (6) Tests page loads and displays results. (7) Responsive behavior: test at 1440px and 1280px — six dashboard cards should wrap gracefully if needed, modals should be properly sized. (8) Run npm test and npm run build to confirm no regressions.

---

## Phase 10 — Build Terminal & UI

- [x] **T099** — Update .build-history/logs/.gitignore to track rotated logs
  - refs: D061
  - Change .build-history/logs/.gitignore from ignore-all (*/!.gitignore) to only ignore active logs (loop.log, watcher.log) and runtime PID state (processes.json). Rotated logs (*-{epoch}.log) will then be picked up by git add .build-history/ in the watcher commitSyncState and copyLogToMain functions.

- [x] **T100** — Add idle timeout to SSE stream endpoint
  - refs: D062
  - In stream/route.ts: import getProcessStatus, accept process query param, add idleCount counter in the 500ms interval. When idleCount >= 10 (5s idle) and process not running, send done event and close. In build-client.tsx: pass process query param to stream URL.

- [x] **T101** — Implement adaptive polling intervals on build page
  - refs: D063
  - In build-client.tsx: (1) Replace fixed 3s setInterval status poll with recursive setTimeout — 3s when running, 30s when idle. (2) Build history poll: only create interval while isRunning, return early when idle. Keep the running→stopped transition refresh.

- [x] **T104** — Fix watcher start button not refreshing UI immediately
  - refs: D065
  - The watcher start button (POST /api/build-runner?process=watcher) does not trigger an immediate status refresh. When idle, polling is at 30s intervals, so the UI can take up to 30s to show the green running state. Fix: after the POST returns successfully in startWatcher(), trigger an immediate status poll by calling the GET endpoint and updating processStatus state. Apply the same immediate-poll pattern to killProcessByName() for consistency.

File: src/app/build/build-client.tsx (startWatcher function ~line 326)

- [x] **T105** — Fix loop log not streaming until page refresh
  - refs: D065
  - After clicking Run Build Loop, the SSE stream effect depends on [activeLog, streamKey] but NOT on processStatus. When streamKey increments, the effect runs but processStatus.logFiles.loop is still empty (stale from last poll). The next poll updates logFiles but does not re-trigger the SSE effect because processStatus is not in the dependency array. Fix: either add the logFile path to SSE effect dependencies, or set logFile from the POST response (which returns { pid, logFile }), or trigger streamKey again after the next successful poll that populates logFiles.

File: src/app/build/build-client.tsx (SSE useEffect ~line 184, startBuild ~line 270)

- [x] **T106** — Commit rotated logs before creating worktrees
  - refs: D066
  - In loop.ts, after pull-sync and the sync state commit but before spawning agents and creating worktrees, add a step that stages and commits any new files in .build-history/logs/ (rotated log files like loop-{epoch}.log). This prevents uncommitted rotated logs from causing issues in worktrees. Only commit if there are staged changes. Use the pattern: git add .build-history/logs/ then check git diff --cached --quiet, commit if not quiet.

File: src/loop.ts (after the pull-sync commit ~line 530)

- [x] **T107** — Split-screen loop and watcher logs on Build page
  - refs: D065
  - deps: T104, T105
  - Replace the single terminal with toggle buttons with a side-by-side split layout. Left column (60% width): loop log terminal. Right column (40% width): watcher log terminal. Each gets its own xterm Terminal instance and its own SSE stream connection. Remove the Loop Log / Watcher Log toggle buttons and the activeLog state. Both terminals are always visible — when a process is not running, show last output or a Not running message. Both streams connect on mount when log files are available. Each terminal independently auto-scrolls. Reuse the existing xterm setup pattern but duplicate it for two instances.

File: src/app/build/build-client.tsx

- [x] **T108** — Change default max parallel from 5 to 1
  - Change the default value of the maxParallel state from 5 to 1 in build-client.tsx line 53: useState<number>(5) to useState<number>(1).

File: src/app/build/build-client.tsx (line 53)

- [x] **T109** — Fix page refresh potentially losing process running state
  - The initial processStatus state defaults to { loop: { running: false }, watcher: { running: false } }. On page refresh, this causes a brief flash of stopped state before polling recovers. If a user clicks Play during this window, they could start a duplicate process. Fix: add an initializing state (default true) that becomes false after the first successful GET /api/build-runner response. Disable all start/stop buttons while initializing is true. Show a subtle loading indicator on the process status bar during initialization.

File: src/app/build/build-client.tsx

- [x] **T110** — Make result format parsing more flexible and normalize on merge
  - refs: D067
  - Two changes:

1. In log-parser.ts, broaden the regex to also match Result: without bold markers, and handle variations like **Result**: Success (colon outside bold), Result: Success (no bold), **Result:**Success (no space after colon). Keep the existing **Result:** format as primary match. Add test cases for all variants.

2. In watcher.ts, before commitWorktreeChanges stages and commits, read the log file in the worktree .build-history/ directory and check if the last result line matches the canonical **Result:** Success/Failed format. If a result is detected in a non-standard format, rewrite that line to the canonical format in the file, then proceed with the normal commit flow.

Files: src/lib/log-parser.ts, src/watcher.ts

- [x] **T111** — Fix terminal viewport only filling ~15% of container on initial start
  - Fix the Build page terminal panels (Loop and Watcher) only filling ~15% of their container height when first started via button click. After a page refresh they correctly fill the full height. Content scrolls fine in the small area — the issue is viewport sizing, not scroll position.

Root cause: Two issues in src/app/build/build-client.tsx:
1. connectStream() calls terminal.clear() (line 301) but never re-calls fitAddon.fit(), so xterm does not recalculate its viewport dimensions to match the container.
2. The initial fitAddon.fit() in initTerminalPanel (line 122) runs synchronously after terminal.open(), but the async dynamic imports mean this executes during a microtask before the complex flexbox layout has fully settled.

Fix:
1. In connectStream(), after clear() and header writeln, add refs.fitAddon.current?.fit() to recalculate viewport dimensions.
2. In initTerminalPanel(), replace the synchronous fit() with an await new Promise(resolve => requestAnimationFrame(resolve)) before fitAddon.fit() to ensure layout has settled.

Files: src/app/build/build-client.tsx

- [x] **T115** — Defer fitAddon.fit() calls via requestAnimationFrame in connectStream and startBuild
  - T111 added fitAddon.fit() in connectStream() after clear(), but the call is synchronous — the browser has not settled the layout yet, so fit() calculates wrong dimensions and the terminal renders as a tiny sliver. The initTerminalPanel fix (requestAnimationFrame before fit) works on page load, but connectStream needs the same treatment.

Additionally, startBuild() (around line 338) calls loopRefs.terminal.current?.clear() and writeln() with NO fit() call at all, before connectStream even runs.

Two changes in src/app/build/build-client.tsx:

1. In connectStream(), change the synchronous fit() call (around line 306) to use requestAnimationFrame:
   BEFORE: refs.fitAddon.current?.fit();
   AFTER:  requestAnimationFrame(() => refs.fitAddon.current?.fit());

2. In startBuild(), after the clear() and writeln() calls (around lines 338-341), add a deferred fit:
   requestAnimationFrame(() => loopRefs.fitAddon.current?.fit());

Files: src/app/build/build-client.tsx

---

## Phase 11 — Edit Mode

- [x] **T112** — Add updateTask and updateDecision server actions with edge diffing
  - refs: D068
  - Add server actions for updating tasks and decisions.

1. In src/app/tasks/actions.ts, add updateTask(input: TaskUpdateInput) server action:
   - TaskUpdateInput: { id, title, status, priority, phase?, phase_name?, instructions, depIds: string[], refIds: string[] }
   - Call updateEntity(id, { name: title, status, attributes: merge existing attrs with { instructions, priority, phase, phase_name } })
   - Diff dependency edges: query current etmpl_depends_on edges where source_id = id (select id, target_id), compare target_ids with depIds, deleteEdge() removed, createEdge() added
   - Diff constrains edges: query current etmpl_constrains edges where target_id = id (select id, source_id), compare source_ids with refIds, deleteEdge() removed, createEdge() added
   - Return refreshed data via fetchTaskDetail(id)

2. In src/app/decisions/actions.ts, add updateDecision(input: DecisionUpdateInput) server action:
   - DecisionUpdateInput: { id, statement, status, rationale, successCriteria? }
   - Call updateEntity(id, { name: statement, status, attributes: merge existing attrs (preserve feedback_log) with { statement, rationale, success_criteria } })
   - No edge diffing needed for decisions (constrained tasks managed from task side)
   - Return refreshed data via fetchDecisionDetail(id)

Reuse existing updateEntity(), createEdge(), deleteEdge() from src/lib/supabase.ts. Handle the PGRST116 edge case in updateEntity when status hasn't changed.

Files: src/app/tasks/actions.ts, src/app/decisions/actions.ts

- [x] **T113** — Add edit mode to detail modal with TaskEditForm and DecisionEditForm
  - refs: D068
  - deps: T112
  - Add edit mode to the shared DetailModal for non-completed tasks and non-active decisions.

1. Create src/components/task-edit-form.tsx:
   - Client component receiving TaskDetailData, onSave callback, onCancel callback
   - Form fields: title (Input), status (Select: pending/in_progress/completed/failed), priority (Select: critical/high/medium/low), phase (Select with phase options), instructions (Textarea)
   - Multi-select searchable dropdowns for dependencies and decision references (reuse pattern from src/app/tasks/add-task-modal.tsx)
   - Fetch options via fetchTasksForSelect() and fetchDecisionsForSelect() on mount
   - On save: call updateTask() server action from T112, then onSave()
   - Save and Cancel buttons at bottom
   - ~200 lines, mirrors AddTaskModal structure

2. Create src/components/decision-edit-form.tsx:
   - Client component receiving DecisionDetailData, onSave callback, onCancel callback
   - Form fields: statement (Input), status (Select: active/challenged/revised/killed/ab_testing), rationale (Textarea), success_criteria (Textarea, optional)
   - On save: call updateDecision() server action from T112
   - ~100 lines

3. Modify src/components/detail-modal.tsx:
   - Add isEditing state (boolean, default false)
   - Add isEditingRef to prevent real-time subscription refreshes during editing
   - Compute canEdit: for tasks status !== completed, for decisions status !== active
   - Add Edit button in DialogHeader when canEdit && !isEditing
   - Conditionally render TaskEditForm/DecisionEditForm when isEditing, otherwise show existing view content
   - Reset isEditing to false on: modal close, navigation stack change, save, cancel
   - On save callback: setIsEditing(false) then reload data

Files: src/components/detail-modal.tsx, src/components/task-edit-form.tsx (new), src/components/decision-edit-form.tsx (new)
Refs: D068

- [x] **T114** — Change default sort order to short_id descending on Tasks and Decisions pages
  - refs: D058
  - Implement D058: both Tasks and Decisions list pages should sort by short_id DESC by default so the most recently added items appear first.

In src/app/tasks/tasks-client.tsx (~line 157-163):
- Change the comment from "Sort by T-number ascending" to "Sort by T-number descending"
- Reverse the sort comparator so higher T-numbers come first (swap a/b or negate the result)

In src/app/decisions/decisions-client.tsx (~line 104-110):
- Change the comment from "Sort by D-number ascending" to "Sort by D-number descending"
- Reverse the sort comparator so higher D-numbers come first

Result: T001/D001 should be on the last page, newest items on the first page.

Files: src/app/tasks/tasks-client.tsx, src/app/decisions/decisions-client.tsx
Refs: D058

---
