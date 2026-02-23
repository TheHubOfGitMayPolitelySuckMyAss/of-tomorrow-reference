
-- Langquest edge templates (T002)
-- company_id: 01KHPEJBDJSFK1Z6F4X1EBC10Q

INSERT INTO edge_templates (id, company_id, name, slug, description, source_template_ids, target_template_ids, attribute_schema, edge_behavior) VALUES

-- 1. player_progress: Player → Scene (tracks scene completion)
('etmpl_lq_player_progress', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Player Progress', 'lq_player_progress',
 'Tracks a player''s progress through scenes',
 '["tmpl_lq_player"]'::jsonb,
 '["tmpl_lq_scene"]'::jsonb,
 '{
   "type": "object",
   "properties": {
     "completed_at": { "type": "number", "description": "Unix epoch ms when scene was completed" },
     "score": { "type": "number" },
     "attempts": { "type": "number" }
   }
 }'::jsonb,
 'static'),

-- 2. scene_sequence: Scene → Scene (ordered scene progression)
('etmpl_lq_scene_sequence', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Scene Sequence', 'lq_scene_sequence',
 'Connects scenes in sequential order within the scene graph',
 '["tmpl_lq_scene"]'::jsonb,
 '["tmpl_lq_scene"]'::jsonb,
 '{
   "type": "object",
   "properties": {
     "condition": { "type": "string", "description": "Condition that triggers this transition (e.g. default, tier_excellent)" },
     "is_default": { "type": "boolean" }
   }
 }'::jsonb,
 'static'),

-- 3. score_for_interaction: PronunciationScore → Interaction
('etmpl_lq_score_for_interaction', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Score For Interaction', 'lq_score_for_interaction',
 'Links a pronunciation score to the interaction it evaluated',
 '["tmpl_lq_pronunciation_score"]'::jsonb,
 '["tmpl_lq_interaction"]'::jsonb,
 '{
   "type": "object",
   "properties": {
     "attempt_number": { "type": "number" },
     "player_id": { "type": "string", "description": "Player who made this attempt" }
   }
 }'::jsonb,
 'static'),

-- 4. choice_leads_to: StoryChoice → Scene (branching)
('etmpl_lq_choice_leads_to', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Choice Leads To', 'lq_choice_leads_to',
 'A story choice that leads to a specific scene or outcome',
 '["tmpl_lq_story_choice"]'::jsonb,
 '["tmpl_lq_scene"]'::jsonb,
 '{
   "type": "object",
   "properties": {
     "condition": { "type": "string" }
   }
 }'::jsonb,
 'static'),

-- 5. earned_badge: Player → Badge
('etmpl_lq_earned_badge', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Earned Badge', 'lq_earned_badge',
 'Player has earned a specific badge',
 '["tmpl_lq_player"]'::jsonb,
 '["tmpl_lq_badge"]'::jsonb,
 '{
   "type": "object",
   "properties": {
     "earned_at": { "type": "number", "description": "Unix epoch ms" },
     "scene_id": { "type": "string", "description": "Scene where badge was earned" }
   }
 }'::jsonb,
 'static'),

-- 6. unlocked_chapter: Player → Chapter
('etmpl_lq_unlocked_chapter', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Unlocked Chapter', 'lq_unlocked_chapter',
 'Player has unlocked access to a chapter',
 '["tmpl_lq_player"]'::jsonb,
 '["tmpl_lq_chapter"]'::jsonb,
 '{
   "type": "object",
   "properties": {
     "unlocked_at": { "type": "number", "description": "Unix epoch ms" }
   }
 }'::jsonb,
 'static'),

-- 7. player_language_pair: Player → Player (self-referencing metadata edge)
('etmpl_lq_player_language_pair', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Player Language Pair', 'lq_player_language_pair',
 'Stores a player''s active language learning pair configuration',
 '["tmpl_lq_player"]'::jsonb,
 '["tmpl_lq_player"]'::jsonb,
 '{
   "type": "object",
   "properties": {
     "native_language": { "type": "string", "description": "e.g. en" },
     "target_language": { "type": "string", "description": "e.g. es-MX" },
     "proficiency_level": { "type": "string", "enum": ["beginner", "intermediate", "advanced"] },
     "active": { "type": "boolean" }
   }
 }'::jsonb,
 'static'),

-- 8. scene_contains_interaction: Scene → Interaction
('etmpl_lq_scene_contains_interaction', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Scene Contains Interaction', 'lq_scene_contains_interaction',
 'A scene contains this interaction as part of its gameplay',
 '["tmpl_lq_scene"]'::jsonb,
 '["tmpl_lq_interaction"]'::jsonb,
 '{
   "type": "object",
   "properties": {
     "is_optional": { "type": "boolean" }
   }
 }'::jsonb,
 'static'),

-- 9. character_in_scene: NPCCharacter → Scene
('etmpl_lq_character_in_scene', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Character In Scene', 'lq_character_in_scene',
 'An NPC character appears in a specific scene',
 '["tmpl_lq_npc_character"]'::jsonb,
 '["tmpl_lq_scene"]'::jsonb,
 '{
   "type": "object",
   "properties": {
     "role_in_scene": { "type": "string", "description": "What role the character plays in this scene" }
   }
 }'::jsonb,
 'static'),

-- 10. narrator_for_scene: NarratorLine → Scene
('etmpl_lq_narrator_for_scene', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Narrator For Scene', 'lq_narrator_for_scene',
 'A narrator line is associated with a specific scene',
 '["tmpl_lq_narrator_line"]'::jsonb,
 '["tmpl_lq_scene"]'::jsonb,
 '{
   "type": "object",
   "properties": {
     "trigger_point": { "type": "string", "enum": ["on_enter", "between_interactions", "on_exit", "on_delay", "on_hint"] }
   }
 }'::jsonb,
 'static');
