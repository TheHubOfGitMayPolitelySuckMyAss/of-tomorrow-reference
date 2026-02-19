# Decisions

---

### D001 — Shared database with the app-builder

**Rationale:** Platform and app-builder share one Supabase instance with the 8-table systems framework schema. Same entity_templates, edge_templates, process_templates, feedback_loop_templates (seeded once, used by both). Different project_id scopes each project's entities. Shared schema means no data duplication and cross-project intelligence works out of the box.

---

### D002 — Platform app is a separate Next.js application

**Rationale:** Standalone Next.js 15 app built BY the app-builder as a submodule project. Connects to the same Supabase instance. Own UI, routes, and features focused on business operations, worker management, and system orchestration — not software development.

---

### D003 — pgvector for semantic search across the learning store

**Rationale:** The learning store — "find experiments similar to this one," "what have we tried in markets like Z?" — is a semantic search problem. Keyword matching on JSONB misses cross-pollination. The embedding column and pgvector index are already created by the app-builder (entities table). Platform adds the search UIs and the embedding generation calls on entity mutations. Cost is one API call per entity create/update.

---

### D004 — Beer's Viable System Model: five functions explicitly represented

**Rationale:** Stafford Beer's VSM requires: operations (tasks/processes), coordination (process templates, LLM routing), control (guardrails, kill-by-default), intelligence (environment scanning), and policy (company purpose). Platform explicitly supports intelligence via market scanning process templates and environment monitoring feedback loops. Without this, the system is reactive rather than proactive.

---

### D005 — Cynefin-aware experiment defaults by scale

**Rationale:** Portfolio experiments are complex (probe-sense-respond): lower confidence thresholds, shorter kill timelines, higher tolerance for surprise. Execution experiments are complicated (sense-analyze-respond): tighter statistical rigor, larger samples, longer evaluation windows. Defaults live on entity_template config or process_template default_guardrails, keyed by experiment scale attribute.

---

### D006 — Learning loop cycle time as a first-class stock

**Rationale:** Boyd's OODA: the entity that cycles faster wins. Track "average learning loop cycle time" as a stock on every business entity. Feedback loop flags increasing cycle times. Dashboard displays cycle time trends alongside prediction accuracy.

---

### D007 — Temporal trend summaries in LLM evaluation context

**Rationale:** When feedback loops pull data_to_include, add a standard trend summary: "this stock increased 12% per period for the last 4 periods." Computed at evaluation time from recent stocks_and_flows records. Gives LLM trajectory context without requiring raw data computation.

---

### D008 — Entity history via Postgres trigger

**Rationale:** Already created by the app-builder (entity_history table + trigger). Platform uses it for: full experiment audit trails, compliance, debugging state transitions. No additional schema needed.

---

### D009 — Experiment creator with mandatory prediction UI

**Rationale:** Core user interaction. Cannot submit without hypothesis, success metric, and prediction. Prediction step is a separate screen — deliberate act, not just a field. Timestamp displayed alongside result for visceral delta visibility.

---

### D010 — Worker communication via Discord bot (v1), extensible to SMS/Twilio

**Rationale:** Discord is free, has rich bot API, threads, voice, good mobile app. Communication abstraction layer so SMS, email, push notifications added later without changing dispatch logic.

---

### D011 — AI transcript and communication mining

**Rationale:** LLMs process all transcripts, chats, and communications to extract: contacts, pain points, buying signals, competitive intel, new ideas, effective techniques. Extracted data becomes entities and edges. Institutional knowledge compounds at scale.

---

### D012 — Contacts as first-class intelligence

**Rationale:** Contact entities with interaction_log, pain_points, buying_signals. Auto-compiled briefings before contact interactions. Pain points reaching critical mass across contacts auto-flag portfolio-level hypotheses.

---

### D013 — Embedded AI chat in test apps for client feedback

**Rationale:** Test apps include AI chat widget with access to decision entities. Collects feedback, creates notes on decisions, flags challenged decisions, creates tasks for fixes. Client feedback feeds directly into the learning loop.

---

### D014 — Dynamic pricing for unclaimed tasks

**Rationale:** Auto-escalate price on schedule. Each escalation is an execution-level experiment. Workers set minimum rates; system matches. Over time, learns market-clearing prices by task type and urgency.

---

### D015 — Worker availability and preference profiles

**Rationale:** Worker attributes: availability_windows, work_mode (online/physical/both), location, transportation, exclusions, minimum_rates. Task matching respects all constraints. Workers can always self-serve regardless — preferences only control push dispatch.

---

### D016 — AI scheduling for human tasks

**Rationale:** AI identifies contact, sends calendar invite, adds notetaker, generates task with time + script + deck + briefing. Worker shows up prepared. AI handles coordination overhead.

---

### D017 — Certification via training + simulated assessment

**Rationale:** Training materials + AI-avatar or form-based assessment. Level from quality metrics. Certification_flow process template manages it. Training content and thresholds are themselves experiments.

---

### D018 — Market intelligence as proactive system function

**Rationale:** Per Beer's VSM intelligence function. market_intelligence process template ingests signals, synthesizes patterns via LLM, generates business hypotheses. environment_scan feedback loop monitors scanning pace vs market change rate.

---

### D019 — Decisions deployable as A/B tests

**Rationale:** Decision status = 'ab_testing' → feature flags → both variants deployed → measure against success_criteria → auto-resolve on statistical significance. Decision entity IS the A/B test record.

---

### D020 — Blast radius control via phased ramps

**Rationale:** New variants start minimal. Track "blast radius" as stock on experiments. Feedback loops flag when exposure expanded faster than confidence warranted.

---

### D021 — Projects as the unit of coordinated work

**Rationale:** Project entities group related tasks with shared context, lifecycle phases, required certifications, handoff capability. Workers commit progress and release for others. Projects connect to businesses via contains edges.

---

### D022 — Platform as multi-tenant SaaS

**Rationale:** company_id on every table from day one. Enterprise licensing of the management infrastructure is a revenue stream. Organizations use platform for their own workforce without running an idea factory.

---

### D023 — Dark theme by default

**Rationale:** All platform UI uses dark theme as default. Consistent with app-builder styling. Tailwind dark mode classes as primary. Light mode supported but not default.

---

### D024 — Production secret management for sensitive endpoints

**Rationale:** CRON endpoints (T028) currently accept a hardcoded CRON_SECRET. Production deployment requires proper environment variable management via .env.local / Vercel env vars. Never commit secrets to source control. All API route handlers that check secrets must read from process.env.

---
