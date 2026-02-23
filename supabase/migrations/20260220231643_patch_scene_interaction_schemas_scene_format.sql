
-- T032: Patch scene and interaction template schemas with missing SCENE_FORMAT fields
-- Adds fields from docs/SCENE_FORMAT.md that were missing from the original T002 seed.

-- 1. Patch tmpl_lq_scene: add next_scene_fail, characters, order, tags, boss_battle, dream_trigger
UPDATE entity_templates
SET attribute_schema = '{
  "type": "object",
  "properties": {
    "scene_type": {
      "type": "string",
      "enum": ["waking", "dream"]
    },
    "pronunciation_threshold": {
      "type": "number",
      "description": "0-100 score required for Good tier"
    },
    "ambient_audio_key": {
      "type": "string"
    },
    "music_key": {
      "type": "string"
    },
    "next_scene_default": {
      "type": "string",
      "description": "Scene ID to advance to on success"
    },
    "next_scene_fail": {
      "type": "string",
      "description": "Scene ID on critical failure (optional, rare)"
    },
    "narrative_prompt": {
      "type": "string",
      "description": "Scene description for narrator"
    },
    "characters": {
      "type": "array",
      "items": { "type": "string" },
      "description": "Character IDs present in this scene"
    },
    "order": {
      "type": "number",
      "description": "Scene order within chapter"
    },
    "tags": {
      "type": "array",
      "items": { "type": "string" },
      "description": "Searchable tags for content management"
    },
    "boss_battle": {
      "type": "boolean",
      "description": "Boss battle scene (no helper available)"
    },
    "dream_trigger": {
      "type": "string",
      "description": "What triggers this dream (e.g. sedation, exhaustion)"
    }
  }
}'::jsonb,
updated_at = extract(epoch from now()) * 1000
WHERE id = 'tmpl_lq_scene';

-- 2. Patch tmpl_lq_interaction: add alternative_phrases, coaching_hint, restructure response_variants
UPDATE entity_templates
SET attribute_schema = '{
  "type": "object",
  "properties": {
    "target_phrase": {
      "type": "string",
      "description": "Ideal phrase the player should say"
    },
    "target_language": {
      "type": "string",
      "description": "e.g. es-MX"
    },
    "intended_meaning": {
      "type": "string",
      "description": "English meaning for semantic evaluation"
    },
    "alternative_phrases": {
      "type": "array",
      "items": { "type": "string" },
      "description": "Other acceptable phrasings in target language"
    },
    "coaching_hint": {
      "type": "string",
      "description": "Hint the inner voice gives on struggle"
    },
    "difficulty_multiplier": {
      "type": "number",
      "description": "Score multiplier based on difficulty"
    },
    "response_variants": {
      "type": "object",
      "description": "Pre-authored NPC responses by tier, each with nested npc_dialogue and narrator_lines",
      "properties": {
        "excellent": {
          "type": "object",
          "description": "Response for score >= 85 + meaning match",
          "properties": {
            "npc_dialogue": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "character": { "type": "string", "description": "Character ID" },
                  "text": { "type": "string", "description": "Dialogue text in target language" },
                  "delivery": { "type": "string", "description": "Delivery notes (e.g. nodding, relieved)" }
                }
              }
            },
            "narrator_lines": {
              "type": "array",
              "items": { "type": "string" },
              "description": "Inner voice narrator lines (native language)"
            }
          }
        },
        "good": {
          "type": "object",
          "description": "Response for score >= threshold + meaning match",
          "properties": {
            "npc_dialogue": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "character": { "type": "string" },
                  "text": { "type": "string" },
                  "delivery": { "type": "string" }
                }
              }
            },
            "narrator_lines": {
              "type": "array",
              "items": { "type": "string" }
            }
          }
        },
        "partial": {
          "type": "object",
          "description": "Response for score < threshold OR meaning miss",
          "properties": {
            "npc_dialogue": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "character": { "type": "string" },
                  "text": { "type": "string" },
                  "delivery": { "type": "string" }
                }
              }
            },
            "narrator_lines": {
              "type": "array",
              "items": { "type": "string" }
            }
          }
        },
        "failed": {
          "type": "object",
          "description": "Response for score < threshold AND meaning miss",
          "properties": {
            "npc_dialogue": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "character": { "type": "string" },
                  "text": { "type": "string" },
                  "delivery": { "type": "string" }
                }
              }
            },
            "narrator_lines": {
              "type": "array",
              "items": { "type": "string" }
            }
          }
        }
      }
    }
  }
}'::jsonb,
updated_at = extract(epoch from now()) * 1000
WHERE id = 'tmpl_lq_interaction';

-- 3. Patch tmpl_lq_narrator_line: update line_type enum to match SCENE_FORMAT values
UPDATE entity_templates
SET attribute_schema = '{
  "type": "object",
  "properties": {
    "text_content": {
      "type": "string"
    },
    "language": {
      "type": "string"
    },
    "audio_url": {
      "type": "string",
      "description": "Pre-generated TTS audio URL"
    },
    "line_type": {
      "type": "string",
      "enum": ["exposition", "hint", "coaching", "feedback", "direction"],
      "description": "exposition=scene description, hint=vocabulary/grammar help, coaching=encouragement on struggle, feedback=post-interaction reaction, direction=stage/action instruction"
    },
    "timing_cue": {
      "type": "string",
      "enum": ["on_enter", "between_interactions", "on_exit", "on_delay", "on_hint"],
      "description": "Legacy timing cue (see narrator_for_scene trigger_point for canonical values)"
    }
  }
}'::jsonb,
updated_at = extract(epoch from now()) * 1000
WHERE id = 'tmpl_lq_narrator_line';

-- 4. Patch etmpl_lq_narrator_for_scene: update trigger_point enum to match SCENE_FORMAT values
UPDATE edge_templates
SET attribute_schema = '{
  "type": "object",
  "properties": {
    "trigger_point": {
      "type": "string",
      "enum": ["scene_start", "pre_interaction", "post_success", "post_failure", "post_retry", "scene_complete"],
      "description": "scene_start=on scene entry, pre_interaction=before player speaks, post_success=after good/excellent tier, post_failure=after partial/failed tier, post_retry=before retry attempt, scene_complete=on scene exit"
    }
  }
}'::jsonb,
updated_at = extract(epoch from now()) * 1000
WHERE id = 'etmpl_lq_narrator_for_scene';
