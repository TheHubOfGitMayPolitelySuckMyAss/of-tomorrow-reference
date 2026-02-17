# T016 — Seed feedback_loop_templates: all 5 default loops

## Attempt 1
**Approach:** INSERT 5 feedback_loop_templates per D010, D025.

**What was done:**
1. Inserted all 5 feedback loop templates:
   - learning_loop (balancing) — compares predictions to results, adjusts methodology
   - worker_skill_progression (reinforcing) — successful tasks increase cert levels
   - dynamic_pricing (balancing) — adjusts pricing on demand/conversion signals
   - pipeline_regulation (balancing) — WIP limits, bottleneck detection
   - business_compounding (reinforcing) — success breeds more experiment budget
2. Each has: observation trigger config, evaluation_criteria (natural language for LLM), available_actions (constrained menu per D010), data_to_include
3. min_confidence thresholds: 0.6-0.8 depending on impact level

**Result:** Success
