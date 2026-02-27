
-- Langquest entity templates (T002)
-- company_id: 01KHPEJBDJSFK1Z6F4X1EBC10Q

INSERT INTO entity_templates (id, company_id, name, slug, description, attribute_schema, lifecycle_states, icon, color) VALUES

-- 1. Player
('tmpl_lq_player', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Player', 'lq_player',
 'A Langquest game player with language learning progress and preferences',
 '{
   "type": "object",
   "properties": {
     "language_pair": { "type": "string", "description": "e.g. en-es" },
     "onboarding_complete": { "type": "boolean" },
     "current_chapter_id": { "type": "string" },
     "current_scene_id": { "type": "string" },
     "total_score": { "type": "number" },
     "streak_count": { "type": "number" },
     "weak_phonemes": { "type": "array", "items": { "type": "string" } },
     "headphones_confirmed": { "type": "boolean" }
   }
 }'::jsonb,
 '[
   {"name": "onboarding", "is_terminal": false, "is_executing": false},
   {"name": "active", "is_terminal": false, "is_executing": true},
   {"name": "paused", "is_terminal": false, "is_executing": false},
   {"name": "archived", "is_terminal": true, "is_executing": false}
 ]'::jsonb,
 'user', '#22C55E'),

-- 2. Chapter
('tmpl_lq_chapter', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Chapter', 'lq_chapter',
 'A story chapter in the Langquest narrative arc',
 '{
   "type": "object",
   "properties": {
     "chapter_number": { "type": "number" },
     "title": { "type": "string" },
     "description": { "type": "string" },
     "is_free": { "type": "boolean" }
   }
 }'::jsonb,
 '[
   {"name": "draft", "is_terminal": false, "is_executing": false},
   {"name": "published", "is_terminal": false, "is_executing": true},
   {"name": "archived", "is_terminal": true, "is_executing": false}
 ]'::jsonb,
 'book-open', '#3B82F6'),

-- 3. Scene
('tmpl_lq_scene', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Scene', 'lq_scene',
 'An individual scene within a chapter, part of the scene graph',
 '{
   "type": "object",
   "properties": {
     "scene_type": { "type": "string", "enum": ["waking", "dream"] },
     "pronunciation_threshold": { "type": "number", "description": "0-100 score required to pass" },
     "ambient_audio_key": { "type": "string" },
     "music_key": { "type": "string" },
     "next_scene_default": { "type": "string", "description": "Default next scene ID" },
     "narrative_prompt": { "type": "string", "description": "Scene description for narrator" }
   }
 }'::jsonb,
 '[
   {"name": "draft", "is_terminal": false, "is_executing": false},
   {"name": "published", "is_terminal": false, "is_executing": true},
   {"name": "archived", "is_terminal": true, "is_executing": false}
 ]'::jsonb,
 'map-pin', '#8B5CF6'),

-- 4. Interaction
('tmpl_lq_interaction', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Interaction', 'lq_interaction',
 'A pronunciation/speaking interaction where the player speaks a target phrase',
 '{
   "type": "object",
   "properties": {
     "target_phrase": { "type": "string", "description": "Phrase the player should say" },
     "target_language": { "type": "string", "description": "e.g. es-MX" },
     "intended_meaning": { "type": "string", "description": "English meaning for semantic evaluation" },
     "difficulty_multiplier": { "type": "number", "description": "Score multiplier based on difficulty" },
     "response_variants": {
       "type": "object",
       "description": "Pre-authored NPC responses by tier",
       "properties": {
         "excellent": { "type": "string" },
         "good": { "type": "string" },
         "partial": { "type": "string" },
         "failed": { "type": "string" }
       }
     }
   }
 }'::jsonb,
 '[
   {"name": "draft", "is_terminal": false, "is_executing": false},
   {"name": "published", "is_terminal": false, "is_executing": true},
   {"name": "archived", "is_terminal": true, "is_executing": false}
 ]'::jsonb,
 'mic', '#F59E0B'),

-- 5. PronunciationScore
('tmpl_lq_pronunciation_score', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Pronunciation Score', 'lq_pronunciation_score',
 'Score result from a pronunciation attempt on an interaction',
 '{
   "type": "object",
   "properties": {
     "overall_score": { "type": "number", "description": "0-100 from Azure" },
     "word_scores": { "type": "array", "items": { "type": "object" } },
     "phoneme_scores": { "type": "array", "items": { "type": "object" } },
     "prosody_score": { "type": "number" },
     "fluency_score": { "type": "number" },
     "transcript": { "type": "string" },
     "meaning_match": { "type": "boolean" },
     "confidence": { "type": "number" },
     "tier": { "type": "string", "enum": ["excellent", "good", "partial", "failed"] },
     "points_earned": { "type": "number" }
   }
 }'::jsonb,
 '[
   {"name": "pending", "is_terminal": false, "is_executing": false},
   {"name": "evaluated", "is_terminal": true, "is_executing": false}
 ]'::jsonb,
 'bar-chart', '#EF4444'),

-- 6. StoryChoice
('tmpl_lq_story_choice', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Story Choice', 'lq_story_choice',
 'A player narrative choice that shapes their story experience',
 '{
   "type": "object",
   "properties": {
     "choice_type": { "type": "string", "enum": ["voice_selection", "love_interest", "story_branch", "identity_detail"] },
     "choice_value": { "type": "string" },
     "scene_id": { "type": "string", "description": "Scene where this choice was made" }
   }
 }'::jsonb,
 '[
   {"name": "pending", "is_terminal": false, "is_executing": false},
   {"name": "chosen", "is_terminal": true, "is_executing": false}
 ]'::jsonb,
 'git-branch', '#EC4899'),

-- 7. Badge
('tmpl_lq_badge', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Badge', 'lq_badge',
 'An achievement badge awarded for milestones',
 '{
   "type": "object",
   "properties": {
     "badge_type": { "type": "string" },
     "criteria": { "type": "object", "description": "Conditions to earn this badge" },
     "icon_key": { "type": "string" },
     "sfx_key": { "type": "string" },
     "description": { "type": "string" }
   }
 }'::jsonb,
 '[
   {"name": "draft", "is_terminal": false, "is_executing": false},
   {"name": "active", "is_terminal": false, "is_executing": true},
   {"name": "retired", "is_terminal": true, "is_executing": false}
 ]'::jsonb,
 'award', '#FBBF24'),

-- 8. VoicePreference
('tmpl_lq_voice_preference', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Voice Preference', 'lq_voice_preference',
 'A player''s selected narrator voice preference',
 '{
   "type": "object",
   "properties": {
     "voice_id": { "type": "string", "description": "ElevenLabs voice ID" },
     "voice_name": { "type": "string" },
     "language": { "type": "string" }
   }
 }'::jsonb,
 '[
   {"name": "pending", "is_terminal": false, "is_executing": false},
   {"name": "selected", "is_terminal": true, "is_executing": false}
 ]'::jsonb,
 'volume-2', '#6366F1'),

-- 9. DreamSequence
('tmpl_lq_dream_sequence', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Dream Sequence', 'lq_dream_sequence',
 'A dream-world practice sequence targeting weak phonemes or skills',
 '{
   "type": "object",
   "properties": {
     "target_phonemes": { "type": "array", "items": { "type": "string" } },
     "practice_type": { "type": "string", "enum": ["phoneme_drill", "vocabulary", "conversation", "flashback"] },
     "difficulty_level": { "type": "number" },
     "source_scene_id": { "type": "string", "description": "Waking scene that triggered this practice" }
   }
 }'::jsonb,
 '[
   {"name": "draft", "is_terminal": false, "is_executing": false},
   {"name": "published", "is_terminal": false, "is_executing": true},
   {"name": "archived", "is_terminal": true, "is_executing": false}
 ]'::jsonb,
 'moon', '#A855F7'),

-- 10. NarratorLine
('tmpl_lq_narrator_line', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'Narrator Line', 'lq_narrator_line',
 'A narrator/inner voice line delivered in the player''s native language',
 '{
   "type": "object",
   "properties": {
     "text_content": { "type": "string" },
     "language": { "type": "string" },
     "audio_url": { "type": "string", "description": "Pre-generated TTS audio URL" },
     "line_type": { "type": "string", "enum": ["description", "coaching", "filler", "instruction"] },
     "timing_cue": { "type": "string", "enum": ["on_enter", "between_interactions", "on_exit", "on_delay", "on_hint"] }
   }
 }'::jsonb,
 '[
   {"name": "draft", "is_terminal": false, "is_executing": false},
   {"name": "recorded", "is_terminal": false, "is_executing": true},
   {"name": "archived", "is_terminal": true, "is_executing": false}
 ]'::jsonb,
 'message-circle', '#14B8A6'),

-- 11. NPCCharacter
('tmpl_lq_npc_character', '01KHPEJBDJSFK1Z6F4X1EBC10Q', 'NPC Character', 'lq_npc_character',
 'A non-player character in the Langquest story world',
 '{
   "type": "object",
   "properties": {
     "voice_id": { "type": "string", "description": "ElevenLabs voice ID" },
     "language": { "type": "string", "description": "Primary language spoken" },
     "character_role": { "type": "string", "description": "Role in the story (nurse, helper, etc.)" },
     "description": { "type": "string" }
   }
 }'::jsonb,
 '[
   {"name": "draft", "is_terminal": false, "is_executing": false},
   {"name": "active", "is_terminal": false, "is_executing": true},
   {"name": "archived", "is_terminal": true, "is_executing": false}
 ]'::jsonb,
 'users', '#F97316');
