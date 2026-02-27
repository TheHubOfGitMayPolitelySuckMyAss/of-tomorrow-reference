
-- project_entities: entities joined through contains edges from project-type entities.
-- Adds project_id column. One row per entity per project (handles multi-project membership).
-- Templates remain unscoped (company-wide) — this only covers entities.
CREATE OR REPLACE VIEW project_entities AS
SELECT
  e.*,
  contain_edge.source_id AS project_id
FROM entities e
JOIN edges contain_edge
  ON contain_edge.target_id = e.id
  AND contain_edge.template_id = 'etmpl_contains'
JOIN entities project_entity
  ON contain_edge.source_id = project_entity.id
  AND project_entity.template_id = 'tmpl_project';

-- project_edges: edges where both source and target belong to the same project.
-- Adds project_id column. Excludes the contains edges that define project membership.
-- An edge appears once per project where both endpoints are members.
CREATE OR REPLACE VIEW project_edges AS
SELECT
  e.*,
  pe_src.project_id AS project_id
FROM edges e
JOIN project_entities pe_src
  ON e.source_id = pe_src.id
  AND pe_src.project_id = pe_src.project_id
JOIN project_entities pe_tgt
  ON e.target_id = pe_tgt.id
  AND pe_tgt.project_id = pe_src.project_id
WHERE e.template_id != 'etmpl_contains';
