# T013 — Seed entity_templates: all 14 default types

## Attempt 1
**Approach:** INSERT 14 entity_templates with attribute_schema, input/output schemas, lifecycle_states, requires_prediction, has_guardrails per decisions D003-D028.

**What was done:**
1. Inserted all 14 entity templates:
   - business (blue), experiment (purple, requires_prediction+has_guardrails), task (green), decision (amber)
   - worker (indigo), certification (pink), contact (teal), project (sky)
   - metric (orange), tool (stone), alert (red), improvement_suggestion (yellow)
   - loop_evaluation (violet), note (slate)
2. Each template has: attribute_schema (JSON Schema), lifecycle_states with is_executing/is_terminal flags, icon, color
3. Only experiment has requires_prediction=true (D007) and has_guardrails=true
4. Decision lifecycle: active → challenged → revised → killed → ab_testing (D026)
5. Task lifecycle includes I/O schemas for assignee workflow (D027)
6. IDs use tmpl_{slug} format for stable seed references

**Result:** Success
