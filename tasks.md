# Tasks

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
  - Pull task and decision entities via contains edges. Generate tasks.md and decisions.md. Create .logs/. Maintain id-map.json. Standalone: npx tsx src/sync/pull.ts.

- [x] **T030** — Build push-sync (src/sync/push.ts)
  - refs: D024, D023, D029
  - deps: T024, T025, T029
  - Read .logs/. Parse results. Update entity status. Call upsertEntityEmbedding() on changes. Drift detection + mutex. Standalone: npx tsx src/sync/push.ts. Tests.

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

- [ ] **T040** — Build dev chat interface
  - refs: D009, D017
  - deps: T024, T025, T033
  - Chat with persistent sessions. Project context (decisions, tasks, recent changes). Semantic search integration. Entity/edge creation via function calling.

- [ ] **T041** — Build build runner page
  - refs: D022, D017
  - deps: T031, T033
  - Run Next Task / Run All Eligible buttons. Spawn loop.ts via API route. Stream stdout/stderr via SSE. Terminal display with ANSI colors. Persist output. Push-sync on completion.

- [ ] **T042** — Build logs viewer page
  - refs: D017
  - deps: T024, T033
  - Task entities with log data. Expandable attempt history. Color-coded result badges. Real-time subscription.

---

## Phase 5 — Graph & System Visualization

- [ ] **T043** — Build graph visualization page
  - refs: D006
  - deps: T024, T033
  - Interactive graph: entities as nodes (colored by template, sized by connections), edges styled by behavior. Filter, zoom, pan, search. Click through to detail.

- [ ] **T044** — Build stocks and flows dashboard
  - refs: D011
  - deps: T024, T033
  - Stock levels as cards with sparklines. Flows breakdown by period. Normal range highlighting. Notes. Time-series drill-down.

- [ ] **T045** — Build feedback loop monitoring page
  - refs: D010
  - deps: T024, T033
  - Active loops with evaluations, action distribution, confidence trends. LLM reasoning display. Declining confidence flags.

---

## Phase 6 — Advanced Features

- [ ] **T046** — Build process template editor
  - refs: D008, D013
  - deps: T038, T043
  - Visual drag-and-drop step editor. Entity template selection per step. Static and LLM routing config. I/O schema compatibility. Version management: fork, compare, promote to SOP.

- [ ] **T047** — Build entity template editor
  - refs: D004, D005
  - deps: T037
  - JSON Schema visual builder for attribute/input/output schemas. Primitive type dropdown. Lifecycle state editor. Form preview.

- [ ] **T048** — LLM-based merge conflict resolution in watcher
  - refs: D022, D033
  - deps: T032
  - Replace the naive theirs-wins conflict resolution in watcher.ts with LLM-based resolution using Claude Code. Reference the old app-builder implementation at ../app-builder/src/watcher.ts. Key steps: (1) Detect conflicts via git status --porcelain (UU/AA/DD/DU/UD markers). (2) Read full conflicted file contents with conflict markers. (3) Read the task log file for context on what the branch was doing. (4) Spawn claude with -p prompt explaining both sides of each conflict, the task context, and instructions to edit files only (no git commands). Use --max-turns 10 and --dangerously-skip-permissions. (5) Validate resolution: check no conflict markers remain, run tsc --noEmit. (6) If valid, git add -A and commit. (7) If invalid, git merge --abort and leave worktree intact for manual resolution. (8) Create safety branch pre-resolve-{taskId} before attempting, delete on success. (9) Controllable via WATCHER_AUTO_RESOLVE env var (default true). Export parseConflictedFiles and isAutoResolveEnabled for testing.

---
