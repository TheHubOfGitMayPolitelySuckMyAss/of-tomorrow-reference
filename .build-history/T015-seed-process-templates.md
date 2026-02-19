# T015 — Seed process_templates: all 7 default workflows

## Attempt 1
**Approach:** INSERT 7 process_templates with purpose, steps (entity_template + routing), feedback_loops per D008, D025.

**What was done:**
1. Inserted all 7 process templates:
   - learning_loop (is_sop=true, sop_confidence=0.95) — core hypothesis→predict→execute→measure→decide
   - software_build — plan→implement→test→review→deploy
   - business_validation — hypothesis→interview→experiment→analyze→decide
   - worker_onboarding — orient→assess→train→certify→activate
   - customer_interview — prepare→conduct→extract insights→create actions
   - ad_experiment — design→predict→launch→monitor→decide
   - certification_flow — self-assess→practice→evaluate→certify
2. Steps reference entity templates and use static or LLM routing with prompts
3. Feedback loop references link to feedback_loop_template slugs
4. Only learning_loop is is_sop=true (D013)

**Result:** Success
