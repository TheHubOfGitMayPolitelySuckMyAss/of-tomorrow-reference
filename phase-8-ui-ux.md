# Phase 8 — UI/UX Improvements

## New Decisions

---

### D039 — Modals replace detail pages for tasks and decisions

**Rationale:** Separate detail pages with back buttons break user flow and require full page navigation to return to context. Task and decision details render in modals triggered from list page rows, dismissible with Escape. Cross-links between tasks and decisions open within modals. Delete /tasks/[id] and /decisions/[id] route directories.

---

### D040 — Rename display to App Builder Of Tomorrow with project name from settings

**Rationale:** The sidebar header is hardcoded to "Of Tomorrow / Platform." Rename to "App Builder Of Tomorrow" with the subtitle showing the project name from settings (not hardcoded). The app-builder is one tool within the larger Of Tomorrow Platform — the display name should reflect this. Also update the project entity name to "App Builder" in the database.

---

### D041 — Build History replaces Logs everywhere

**Rationale:** The concept of "logs" is fully replaced by "build history." Rename the .logs/ directory to .build-history/, rename all related functions (logsDir → buildHistoryDir, logPath → buildHistoryPath, LOG_DIR → BUILD_HISTORY_DIR), update every code reference and test, and update AGENTS.md documentation. The standalone Logs page duplicates task information already visible in the Tasks list and Build page — integrate build history as a panel within the Build page. No separate Logs nav item. There are 19+ references across 9 files including paths.ts, paths.test.ts, watcher.ts, watcher.test.ts, loop.ts, push.ts, pull.ts, settings-client.tsx, and AGENTS.md.

---

### D042 — Remove Graph, Chat, and Logs pages

**Rationale:** Graph lacks click-to-detail interactivity and is unreadable at current entity density — reintroduce when there's a specific use case. Chat is a local pattern-matching engine that's weaker than Claude Code/Cowork for project queries. Logs fold into Build History on the Build page. Per D038: if it's not in the nav, delete the code.

---

### D043 — Bulk import uses existing markdown format with validation preview

**Rationale:** Tasks and decisions can be bulk-added via textarea modals using the same markdown format as tasks.md and decisions.md. The format is already proven across 69 tasks and 32 decisions. Parse input on change, show validation preview with errors highlighted, require confirmation before saving to database. Same format for both single-item and bulk-add modals.

---

### D044 — Tests page for viewing full test results

**Rationale:** The test-health API endpoint (T068) exists but only surfaces as a dashboard card showing passed/total. A dedicated Tests page shows the full vitest JSON report grouped by file, with pass/fail per individual test, duration, and a re-run button. Useful for monitoring test health during active development.

---

## New Tasks

---

## Phase 8 — UI/UX Improvements

- [ ] **T070** — Rename project to "App Builder" and update sidebar header
  - refs: D040
  - Update the project entity name from "Dev Of Tomorrow" to "App Builder" in the database. Update app-sidebar.tsx: change header from "Of Tomorrow / Platform" to "App Builder Of Tomorrow" with subtitle showing the project name fetched from settings/config (not hardcoded). Remove the "Project" and "Tools" section group labels from sidebar — the nav list is short enough without grouping.

- [ ] **T071** — Rename .logs/ to .build-history/ and update all references
  - refs: D041
  - Fully replace the "logs" concept with "build history." Rename the .logs/ directory to .build-history/ on disk. Rename functions: logsDir() → buildHistoryDir(), logPath() → buildHistoryPath() in src/lib/paths.ts. Find and update ALL references to .logs/ across the entire codebase — there are 19+ references across 9 files including: src/lib/paths.ts and paths.test.ts, src/watcher.ts (6 refs including hardcoded git add .logs/ commands), src/watcher.test.ts (3 refs in test data/assertions), src/sync/push.ts, src/sync/pull.ts, src/loop.ts (including the agent spawn prompt at line 368 that tells agents to create files in .logs/), src/app/settings/settings-client.tsx (UI label), and AGENTS.md (3 refs in docs). Update file naming pattern from .logs/T{number}-{slug}.md to .build-history/T{number}-{slug}.md. Run npm test and npm run build to verify no broken references.

- [ ] **T072** — Remove Graph, Chat, and Logs pages and update nav
  - refs: D042, D038
  - deps: T071
  - Delete src/app/graph/ (entire directory), src/app/chat/ (entire directory), src/app/logs/ (entire directory — the page route only). Preserve any API routes under src/app/api/ that serve build history data (e.g., src/app/api/logs/) — these are consumed by the dashboard and task detail views. Remove Graph, Chat, and Logs nav items from app-sidebar.tsx. Move Settings to appear after Build in the sidebar nav. Remove any imports or references to deleted pages. Uninstall @xyflow/react and related graph dependencies if no longer used elsewhere. Run npm run build to verify no broken imports.

- [ ] **T073** — Replace task and decision detail pages with modals
  - refs: D039
  - deps: T062, T064
  - Convert task detail (currently /tasks/[id]) into a modal component rendered on the /tasks list page. Trigger: clicking a row opens the modal with that task's detail content (instructions, dependencies, decision references, build history). Convert decision detail (currently /decisions/[id]) into a modal component rendered on the /decisions list page. Same trigger pattern. Both modals: dismiss with Escape key or clicking outside, render cross-links as buttons that swap modal content (clicking a decision ref from a task modal opens that decision's detail in the same modal, with back navigation within the modal). Delete src/app/tasks/[id]/ and src/app/decisions/[id]/ route directories. Update any internal links that pointed to /tasks/[id] or /decisions/[id] to use the modal trigger instead.

- [ ] **T074** — Dashboard: six-card row, clickable cards, sync status, remove quick actions
  - refs: D040
  - deps: T070, T072
  - Reflow the six dashboard stat cards (Total Tasks, In Progress, Failed, Completed, Completion %, Test Health) into a single row on desktop. Each card is clickable: Total/In Progress/Failed/Completed link to /tasks pre-filtered by status, Completion stays on dashboard, Test Health links to /tests. Add a sync status indicator in the upper-right header area with a cloud icon — shows last sync time, green when healthy/red when stale. Create a server action or API route that triggers pullSync() so clicking the sync indicator refreshes from DB. Remove the Quick Actions section entirely. Update Decisions Needing Attention to show challenged and ab_testing decisions, plus decisions with zero constrained tasks that are older than 24 hours (to avoid flagging newly-created decisions).

- [ ] **T075** — Tasks page: fix sort order, add task creation modals
  - refs: D043, D027
  - deps: T073
  - Fix the task list table sort order to start at T001 and sort ascending by short_id numeric value (not string sort — T002 before T010). Add two buttons in the upper-right area: "Add Task" opens a modal form with fields for title, instructions, phase, priority, dependencies (multi-select from existing tasks), decision references (multi-select from existing decisions). "Bulk Add" opens a modal with a textarea accepting the tasks.md markdown format (checkbox + bold short_id + title, indented refs/deps/instructions). On textarea change, parse the markdown, display a validation preview showing parsed tasks with any errors highlighted (missing fields, invalid refs, duplicate IDs). Require confirm button click to save. On save, create task entities in database with contains edges from project, depends_on edges, serves/constrains edges.

- [ ] **T076** — Decisions page: add columns, add decision creation modals
  - refs: D043, D026
  - deps: T073
  - Add two columns to the decisions list table: Status (with colored badge) and Tasks (count of constrained tasks, clickable to filter). Add two buttons in the upper-right area: "Add Decision" opens a modal form with fields for statement, rationale, success_criteria, status. "Bulk Add" opens a modal with a textarea accepting the decisions.md markdown format (### short_id — statement, **Rationale:** text). On textarea change, parse the markdown, display a validation preview showing parsed decisions with any errors highlighted. Require confirm button click to save. On save, create decision entities in database with contains edges from project.

- [ ] **T077** — Build page: replace unused build runs with task-level build history
  - refs: D041
  - deps: T071, T072
  - Remove the unused BuildRun concept from the Build page — delete createBuildRun, updateBuildRun, listBuildRuns from build actions and remove the "Build History" sidebar that shows "No build runs yet." Replace with a build history panel showing task-level build history from .build-history/ directory, sourced from the old Logs page content. Show all tasks with build history sorted by most recent timestamp. Each entry: task short_id + title, attempt count, last result badge (Success/Failed), timestamp. Expandable to show full attempt logs with approach, what was done, and result. Add status filter dropdown (matching the old Logs page filter). The Build page becomes the single location for both running builds and viewing build history.

- [ ] **T078** — Create Tests page
  - refs: D044
  - deps: T068, T072
  - Create /tests route with page.tsx, actions.ts, tests-client.tsx. Add "Tests" nav item to sidebar (after Build, before Settings). Server action calls /api/test-health endpoint. Client displays: summary bar (total, passed, failed, duration), test results grouped by file with collapsible sections, each test showing name, pass/fail icon, duration in ms. Add "Re-run Tests" button that re-calls the API (bypassing the 5-minute cache — add a cache-bust param or force-refresh option to the API). Show loading state while tests run (can take up to 120s). Color-code: green header for all-pass files, red for files with failures.

- [ ] **T079** — Settings: color-code health indicators, consolidate layout
  - refs: D032
  - deps: T071
  - Add green color to Valid, Healthy, and Found badges in settings (green background/text for positive status). Add red treatment for invalid/unhealthy/not-found states. Move the three file-found indicators (tasks.md, decisions.md, .build-history/) into a single horizontal row instead of stacked layout. Add a loading spinner and success/error feedback to the "Test Connection" button — currently no visual response after clicking.

- [ ] **T080** — Polish: hover states, dependency tooltips, markdown rendering
  - deps: T073, T075, T076, T077
  - Add visible hover states to all clickable table rows in Tasks, Decisions, and Build History (subtle background highlight + pointer cursor). Add tooltips to dependency badge chips on the Tasks list — hover shows the dependency task's title without needing to click through. Render markdown properly in build history content across all views (task modals, build history panel) — currently raw asterisks show instead of bold text. Use a lightweight markdown renderer (e.g., react-markdown or a simple regex-based formatter for bold/lists only).

- [ ] **T081** — Verify navigation, modals, and responsive behavior
  - deps: T074, T075, T076, T077, T078, T079, T080
  - End-to-end verification: (1) All dashboard cards link to correct pages with correct filters. (2) Task and decision modals open/close with Escape, cross-links work within modals (task→decision→task navigation). (3) Sync status indicator shows correct state and refreshes on click. (4) Add Task/Decision and Bulk Add modals parse, validate, and save correctly. (5) Build History panel shows accurate data from .build-history/ directory. (6) Tests page loads and displays results. (7) Responsive behavior: test at 1440px and 1280px — six dashboard cards should wrap gracefully if needed, modals should be properly sized. (8) Run npm test and npm run build to confirm no regressions.
