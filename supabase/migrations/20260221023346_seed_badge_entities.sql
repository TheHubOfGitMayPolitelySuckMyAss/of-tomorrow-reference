-- Seed Badge entities for Langquest (T019)
-- Badge types: streak, accuracy, milestone, special
-- Per D022: points, badges, chapter scores, streak tracking

INSERT INTO entities (id, company_id, template_id, name, short_id, status, attributes, created_at, updated_at) VALUES

-- Streak badges
('ent_lq_badge_streak_3', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'tmpl_lq_badge', 'Hot Streak', 'badge-streak-3', 'active',
 '{"badge_type": "streak", "criteria": {"type": "streak", "min_streak": 3, "qualifying_tiers": ["excellent", "good"]}, "icon_key": "streak_3", "sfx_key": "badge_fanfare", "description": "Get 3 excellent or good results in a row"}'::jsonb,
 extract(epoch from now()) * 1000, extract(epoch from now()) * 1000),

('ent_lq_badge_streak_5', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'tmpl_lq_badge', 'On Fire', 'badge-streak-5', 'active',
 '{"badge_type": "streak", "criteria": {"type": "streak", "min_streak": 5, "qualifying_tiers": ["excellent", "good"]}, "icon_key": "streak_5", "sfx_key": "badge_fanfare", "description": "Get 5 excellent or good results in a row"}'::jsonb,
 extract(epoch from now()) * 1000, extract(epoch from now()) * 1000),

('ent_lq_badge_streak_10', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'tmpl_lq_badge', 'Unstoppable', 'badge-streak-10', 'active',
 '{"badge_type": "streak", "criteria": {"type": "streak", "min_streak": 10, "qualifying_tiers": ["excellent", "good"]}, "icon_key": "streak_10", "sfx_key": "badge_fanfare_epic", "description": "Get 10 excellent or good results in a row"}'::jsonb,
 extract(epoch from now()) * 1000, extract(epoch from now()) * 1000),

-- Accuracy badges
('ent_lq_badge_excellent_first', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'tmpl_lq_badge', 'Nailed It', 'badge-excellent-first', 'active',
 '{"badge_type": "accuracy", "criteria": {"type": "tier_count", "tier": "excellent", "min_count": 1}, "icon_key": "excellent_first", "sfx_key": "badge_fanfare", "description": "Score your first excellent rating"}'::jsonb,
 extract(epoch from now()) * 1000, extract(epoch from now()) * 1000),

('ent_lq_badge_excellent_10', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'tmpl_lq_badge', 'Precision Speaker', 'badge-excellent-10', 'active',
 '{"badge_type": "accuracy", "criteria": {"type": "tier_count", "tier": "excellent", "min_count": 10}, "icon_key": "excellent_10", "sfx_key": "badge_fanfare", "description": "Score 10 excellent ratings"}'::jsonb,
 extract(epoch from now()) * 1000, extract(epoch from now()) * 1000),

('ent_lq_badge_excellent_25', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'tmpl_lq_badge', 'Master Linguist', 'badge-excellent-25', 'active',
 '{"badge_type": "accuracy", "criteria": {"type": "tier_count", "tier": "excellent", "min_count": 25}, "icon_key": "excellent_25", "sfx_key": "badge_fanfare_epic", "description": "Score 25 excellent ratings"}'::jsonb,
 extract(epoch from now()) * 1000, extract(epoch from now()) * 1000),

-- Milestone badges
('ent_lq_badge_first_interaction', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'tmpl_lq_badge', 'First Words', 'badge-first-interaction', 'active',
 '{"badge_type": "milestone", "criteria": {"type": "interaction_count", "min_count": 1}, "icon_key": "first_interaction", "sfx_key": "badge_fanfare", "description": "Complete your first interaction"}'::jsonb,
 extract(epoch from now()) * 1000, extract(epoch from now()) * 1000),

('ent_lq_badge_scene_complete', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'tmpl_lq_badge', 'Scene Clear', 'badge-scene-complete', 'active',
 '{"badge_type": "milestone", "criteria": {"type": "scene_complete_count", "min_count": 1}, "icon_key": "scene_complete", "sfx_key": "badge_fanfare", "description": "Complete your first scene"}'::jsonb,
 extract(epoch from now()) * 1000, extract(epoch from now()) * 1000),

('ent_lq_badge_chapter_complete', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'tmpl_lq_badge', 'Chapter Champion', 'badge-chapter-complete', 'active',
 '{"badge_type": "milestone", "criteria": {"type": "chapter_complete"}, "icon_key": "chapter_complete", "sfx_key": "badge_fanfare_epic", "description": "Complete an entire chapter"}'::jsonb,
 extract(epoch from now()) * 1000, extract(epoch from now()) * 1000),

-- Special badges
('ent_lq_badge_no_hints', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'tmpl_lq_badge', 'No Help Needed', 'badge-no-hints', 'active',
 '{"badge_type": "special", "criteria": {"type": "scene_no_hints"}, "icon_key": "no_hints", "sfx_key": "badge_fanfare", "description": "Complete a scene without using any hints"}'::jsonb,
 extract(epoch from now()) * 1000, extract(epoch from now()) * 1000),

('ent_lq_badge_perfect_scene', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'tmpl_lq_badge', 'Flawless', 'badge-perfect-scene', 'active',
 '{"badge_type": "special", "criteria": {"type": "scene_all_excellent"}, "icon_key": "perfect_scene", "sfx_key": "badge_fanfare_epic", "description": "Score excellent on every interaction in a scene"}'::jsonb,
 extract(epoch from now()) * 1000, extract(epoch from now()) * 1000),

('ent_lq_badge_points_500', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'tmpl_lq_badge', 'Rising Star', 'badge-points-500', 'active',
 '{"badge_type": "milestone", "criteria": {"type": "total_points", "min_points": 500}, "icon_key": "points_500", "sfx_key": "badge_fanfare", "description": "Earn 500 total points"}'::jsonb,
 extract(epoch from now()) * 1000, extract(epoch from now()) * 1000),

('ent_lq_badge_points_2000', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'tmpl_lq_badge', 'Language Hero', 'badge-points-2000', 'active',
 '{"badge_type": "milestone", "criteria": {"type": "total_points", "min_points": 2000}, "icon_key": "points_2000", "sfx_key": "badge_fanfare_epic", "description": "Earn 2000 total points"}'::jsonb,
 extract(epoch from now()) * 1000, extract(epoch from now()) * 1000);

-- Create contains edges from the Langquest project to each badge
INSERT INTO edges (id, company_id, template_id, source_id, target_id, attributes, sort_order, created_at, updated_at)
SELECT
  'edge_lq_badge_' || row_number() OVER (ORDER BY e.id) AS id,
  '01KHPEJBDJSFK1Z6F4X1EBC10Q',
  'etmpl_contains',
  '01KHYDP42CG41P1RQWD6CBGNP3',
  e.id,
  '{}'::jsonb,
  row_number() OVER (ORDER BY e.id),
  extract(epoch from now()) * 1000,
  extract(epoch from now()) * 1000
FROM entities e
WHERE e.template_id = 'tmpl_lq_badge'
  AND e.company_id = '01KHPEJBDJSFK1Z6F4X1EBC10Q';
