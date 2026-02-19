# T014 — Seed edge_templates: all 15 default types

## Attempt 1
**Approach:** INSERT 15 edge_templates with source/target constraints, attribute_schema, edge_behavior per decisions D006, D025.

**What was done:**
1. Inserted all 15 edge templates:
   - contains (hierarchical), depends_on (task deps), serves (purpose), constrains (decisions)
   - assigned_to (worker), holds_certification (worker→cert), requires_certification (task→cert)
   - associated_with (general), measures (metric→entity), improved_from (versioning)
   - triggers (event-driven, edge_behavior='trigger'), used_by (tool→entity)
   - proposes_improvement_to (suggestion→entity), evaluated_by (entity→loop_evaluation)
   - annotates (note→any entity)
2. Source/target template constraints defined per relationship semantics
3. Attribute schemas on edges that carry metadata (depends_on has dependency_type, assigned_to has assigned_at, etc.)
4. IDs use etmpl_{slug} format for stable seed references

**Result:** Success
