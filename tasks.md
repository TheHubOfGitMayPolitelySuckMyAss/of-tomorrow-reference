# Tasks

---

## Phase 0 — Database Extensions & Seed Data

- [x] **T001** — Seed additional process_templates for platform operations
  - refs: D004, D018
  - INSERT process_templates for: market_intelligence (scan environment for opportunities/threats), worker_task_dispatch (match tasks to qualified workers), client_feedback_loop (collect and route client feedback), sales_outreach (research, outreach, track, schedule), transcript_processing (extract entities from unstructured text). Define steps with entity_template refs and LLM routing criteria.

- [x] **T002** — Seed additional feedback_loop_templates for platform operations
  - refs: D004, D018, D005, D006
  - INSERT feedback_loop_templates for: environment_scan (reinforcing — scanning pace vs market change), cycle_time_monitor (balancing — flag increasing cycle times), blast_radius_control (balancing — exposure vs confidence), task_claim_rate (balancing — claim rates trigger pricing/cert adjustments), worker_churn_detection (balancing — declining activity triggers check-in).

- [x] **T003** — Seed Cynefin-aware experiment defaults
  - refs: D005
  - UPDATE experiment entity_template config with scale-specific defaults. Portfolio: {sop_confidence: 0.6, max_days_to_kill: 14, min_sample: 3}. Business: {sop_confidence: 0.75, max_days_to_kill: 7, min_sample: 5}. Execution: {sop_confidence: 0.9, max_days_to_kill: 2, min_sample: 20, require_statistical_significance: true}.

---

## Phase 1 — Platform App Scaffold

- [x] **T004** — Initialize platform Next.js 15 project
  - refs: D002, D023
  - Create Next.js 15 app: App Router, TypeScript, Tailwind (dark default), shadcn/ui. Add @supabase/supabase-js, ulid, ajv, openai (for embeddings). Configure .oftomorrow/config.json pointing to shared Supabase with platform project_id. Set up app-builder as git submodule in dev/.

- [x] **T005** — Create shared library: entity/edge/process CRUD with embeddings
  - refs: D003
  - deps: T004
  - src/lib/supabase.ts with entity/edge/process helpers (same pattern as app-builder). Add embedding generation on createEntity/updateEntity via embeddings API. Add semanticSearch(query, templateSlug?, limit?). Add getEntityHistory(entityId). Tests.

- [x] **T006** — Create trend summary utility
  - refs: D007
  - deps: T004
  - src/lib/trend-summary.ts. summarizeTrend(entityId, stockName, periods?) → {direction, magnitude_pct, duration_periods, summary}. Reads recent stocks_and_flows, computes linear trend. Summary string for LLM context. Tests.

- [x] **T007** — Create communication abstraction layer
  - refs: D010
  - deps: T004
  - src/lib/communication.ts. Interface: CommunicationChannel { send, sendTaskOffer, sendTrainingNotification, listen }. Implement DiscordChannel as v1 provider. Route by worker notification preferences. Tests with mock channel.

- [x] **T008** — Build platform app layout with navigation
  - refs: D002, D023
  - deps: T004
  - Dark theme default. Sidebar sections: Overview (Dashboard, Businesses, Portfolio), Operations (Experiments, Tasks, Workers, Projects), Intelligence (Contacts, Learning Store, Market Signals), System (Processes, Stocks & Flows, Feedback Loops, Graph), Tools (Chat, Settings).

---

## Phase 2 — Core Business Operations

- [x] **T009** — Build business management pages
  - refs: D004
  - deps: T005, T008
  - Build business management pages

- [x] **T010** — Build experiment lifecycle pages
  - refs: D005, D009
  - deps: T005, T008
  - Build experiment lifecycle pages

- [x] **T011** — Build prediction accuracy dashboard
  - refs: D006, D019
  - deps: T005, T006, T008
  - Build prediction accuracy dashboard

---

## Phase 3 — Worker Management

- [x] **T012** — Build worker registration and profile pages
  - refs: D010, D015
  - deps: T005, T007, T008
  - Build worker registration and profile pages

- [x] **T013** — Build certification and training system
  - refs: D017
  - deps: T005, T008
  - Build certification and training system

- [x] **T014** — Build task matching and dispatch engine
  - refs: D015, D014, D016
  - deps: T005, T007, T012, T013
  - Build task matching and dispatch engine

- [x] **T015** — Build dynamic pricing system
  - refs: D014
  - deps: T014, T002
  - Build dynamic pricing system

---

## Phase 4 — Intelligence & Learning

- [x] **T016** — Build contact intelligence pages
  - refs: D012
  - deps: T005, T008
  - Build contact intelligence pages

- [x] **T017** — Build transcript processing pipeline
  - refs: D011
  - deps: T005, T007
  - Build transcript processing pipeline

- [x] **T018** — Build learning store search
  - refs: D003
  - deps: T005, T008
  - Build learning store search

- [x] **T019** — Build market intelligence system
  - refs: D018
  - deps: T005, T017
  - Build market intelligence system

---

## Phase 5 — System Visualization & Operations

- [x] **T020** — Build stocks and flows operations dashboard
  - refs: D006
  - deps: T005, T006, T008
  - Build stocks and flows operations dashboard

- [x] **T021** — Build feedback loop operations center
  - refs: D010
  - deps: T005, T008
  - Build feedback loop operations center

- [x] **T022** — Build system graph explorer
  - refs: D004
  - deps: T005, T008
  - Build system graph explorer

- [x] **T023** — Build process monitoring dashboard
  - refs: D008
  - deps: T005, T008
  - Build process monitoring dashboard

---

## Phase 6 — Communication & Integration

- [x] **T024** — Build Discord bot for worker interaction
  - refs: D010
  - deps: T007, T014
  - Build Discord bot for worker interaction

- [x] **T025** — Build embedded feedback widget for test apps
  - refs: D013
  - deps: T005
  - Build embedded feedback widget for test apps

- [x] **T026** — Build calendar and scheduling integration
  - refs: D016
  - deps: T007, T014
  - Build calendar and scheduling integration

---

## Phase 7 — Advanced Operations

- [x] **T027** — Build A/B testing deployment system
  - refs: D019
  - deps: T005, T009
  - Build A/B testing deployment system

- [x] **T028** — Build stock observation collection scheduler
  - refs: D006
  - deps: T005, T006
  - Build stock observation collection scheduler

- [x] **T029** — Build improvement suggestion and SOP management system
  - refs: D005
  - deps: T005, T008, T023
  - Build improvement suggestion and SOP management system

- [x] **T030** — Build portfolio management dashboard
  - refs: D004, D018
  - deps: T009, T011, T020
  - Build portfolio management dashboard

- [x] **T031** — Build manual business idea research process template
  - refs: D018
  - deps: T001
  - Build manual business idea research process template

- [x] **T032** — Build human fallback task template for blocked scrapers
  - refs: D018
  - deps: T001
  - Build human fallback task template for blocked scrapers

---

## Phase 8 — Bug Fixes & Quality

- [x] **T033** — Fix getEntityRoute missing export
  - The build fails because getEntityRoute is used in several components but not exported from the shared library. Find where getEntityRoute is defined (likely in src/lib/ or src/utils/), verify its implementation maps entity template IDs to URL routes, and ensure it is properly exported. Run next build to confirm the fix resolves the compilation error.

- [x] **T034** — Verify and align Next.js version configuration
  - T004 installed Next.js but the version may have shifted to 16.x (beyond the intended 15 App Router). Check package.json for the actual installed version. If on 16.x, evaluate whether to pin to 15.x or embrace 16.x. Update package.json accordingly. Verify next build and next dev still work. Update any documentation references to the correct version.

- [x] **T035** — Add server action tests for layout and page modules
  - deps: T033
  - T008 (app layout), T009 (business pages), T010 (experiment pages), and T011 (prediction dashboard) created server actions but no tests. Write vitest tests for each server action module covering: successful CRUD operations, error handling, input validation. Follow the test patterns established in T005. Target files: src/app/businesses/actions.ts, src/app/experiments/actions.ts, and any other actions.ts files from T008-T011.

- [x] **T036** — Validate z-test statistical implementation
  - T027 implemented a hand-rolled z-test for proportions in the A/B testing analysis. Validate the statistical formulas against a reference implementation (e.g., scipy.stats). Write tests with known inputs and expected outputs to confirm: pooled proportion calculation, z-score computation, p-value derivation, confidence interval bounds. If errors are found, fix the implementation. Consider whether to add a lightweight stats library instead of hand-rolling.

- [x] **T037** — Add UI error handling for OpenAI API dependency
  - T017 (market signal scraping) and T019 (contact enrichment) call OpenAI API but lack graceful error handling in the UI. If the API key is missing or the API returns errors, the user should see a clear message rather than an unhandled exception. Add: (1) check for OPENAI_API_KEY env var presence, show setup instructions if missing, (2) try/catch around API calls with user-facing error toasts, (3) loading states during API calls. Follow existing shadcn/ui toast patterns.

- [x] **T038** — Implement production secret management for CRON endpoints
  - refs: D024
  - T028 built the stock observation scheduler with a CRON_SECRET check. Currently the secret may be hardcoded or use a placeholder. Per D024, refactor all API route handlers that check secrets to read from process.env.CRON_SECRET. Add the secret to .env.example with a placeholder. Ensure the cron endpoint returns 401 with a clear message when the secret is missing or wrong. Document the required env vars in README or .env.example.

---

## Phase 9 — Feature Completion

- [x] **T039** — Build feedback loop execution engine
  - deps: T021
  - T021 built feedback loop visualization and CRUD but left the actual execution engine as a stub. Build the engine that: (1) triggers feedback loops on schedule or event, (2) collects stock observations from configured sources, (3) evaluates loop conditions/thresholds, (4) fires configured actions when thresholds are met. Integrate with the existing feedback_loop_templates and stocks_and_flows tables. Add tests for the execution logic.

- [x] **T040** — Wire dispatch process orchestration engine
  - deps: T014
  - T014 built process template CRUD and visualization but the actual dispatch/orchestration is a stub. Wire up the process engine to: (1) instantiate a process from a template, (2) execute steps in sequence respecting dependencies, (3) track step status (pending/running/completed/failed), (4) handle step failures with retry or skip logic, (5) update process status on completion. Connect to the processes table and update UI to show live process execution state.

- [x] **T041** — Add dynamic pricing cron trigger
  - deps: T015
  - T015 built the pricing experiment UI and analysis but pricing updates require manual triggering. Add a cron-triggered API route that: (1) finds active pricing experiments, (2) checks if enough data has been collected for statistical significance, (3) auto-advances experiments that reach significance, (4) optionally applies winning price to the business entity. Follow the cron pattern from T028 (CRON_SECRET auth). Per D024, use env-based secrets.

- [x] **T042** — Add graph explorer pagination and lazy loading
  - deps: T022
  - T022 built the graph explorer but loads all entities and edges at once. For large datasets this will be slow. Add: (1) pagination or virtual scrolling for the entity/edge lists, (2) lazy loading of graph data — load visible nodes first, fetch connected nodes on expand, (3) search/filter to narrow the graph view, (4) performance optimization for the D3/force-graph rendering with many nodes. Test with 100+ entities to verify performance.

---
