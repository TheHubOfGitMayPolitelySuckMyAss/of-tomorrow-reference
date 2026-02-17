export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      edge_templates: {
        Row: {
          attribute_schema: Json | null
          company_id: string
          config: Json | null
          created_at: number
          description: string | null
          edge_behavior: string | null
          id: string
          max_incoming: number | null
          max_outgoing: number | null
          name: string
          slug: string
          source_template_ids: Json | null
          target_template_ids: Json | null
          trigger_config: Json | null
          updated_at: number
        }
        Insert: {
          attribute_schema?: Json | null
          company_id: string
          config?: Json | null
          created_at?: number
          description?: string | null
          edge_behavior?: string | null
          id: string
          max_incoming?: number | null
          max_outgoing?: number | null
          name: string
          slug: string
          source_template_ids?: Json | null
          target_template_ids?: Json | null
          trigger_config?: Json | null
          updated_at?: number
        }
        Update: {
          attribute_schema?: Json | null
          company_id?: string
          config?: Json | null
          created_at?: number
          description?: string | null
          edge_behavior?: string | null
          id?: string
          max_incoming?: number | null
          max_outgoing?: number | null
          name?: string
          slug?: string
          source_template_ids?: Json | null
          target_template_ids?: Json | null
          trigger_config?: Json | null
          updated_at?: number
        }
        Relationships: []
      }
      edges: {
        Row: {
          attributes: Json | null
          company_id: string
          created_at: number
          id: string
          sort_order: number | null
          source_id: string
          status: string | null
          target_id: string
          template_id: string
          updated_at: number
        }
        Insert: {
          attributes?: Json | null
          company_id: string
          created_at?: number
          id: string
          sort_order?: number | null
          source_id: string
          status?: string | null
          target_id: string
          template_id: string
          updated_at?: number
        }
        Update: {
          attributes?: Json | null
          company_id?: string
          created_at?: number
          id?: string
          sort_order?: number | null
          source_id?: string
          status?: string | null
          target_id?: string
          template_id?: string
          updated_at?: number
        }
        Relationships: []
      }
      entities: {
        Row: {
          adjusted_variable: string | null
          assignee_id: string | null
          assignee_type: string | null
          attributes: Json | null
          company_id: string
          created_at: number
          created_by: string | null
          decision: string | null
          delta: Json | null
          embedding: string | null
          guardrail_metrics: Json | null
          hypothesis: string | null
          id: string
          input_data: Json | null
          name: string
          output_data: Json | null
          parent_id: string | null
          prediction: Json | null
          result: Json | null
          short_id: string | null
          status: string | null
          stock_observations: Json | null
          template_id: string
          updated_at: number
          version: number | null
        }
        Insert: {
          adjusted_variable?: string | null
          assignee_id?: string | null
          assignee_type?: string | null
          attributes?: Json | null
          company_id: string
          created_at?: number
          created_by?: string | null
          decision?: string | null
          delta?: Json | null
          embedding?: string | null
          guardrail_metrics?: Json | null
          hypothesis?: string | null
          id: string
          input_data?: Json | null
          name: string
          output_data?: Json | null
          parent_id?: string | null
          prediction?: Json | null
          result?: Json | null
          short_id?: string | null
          status?: string | null
          stock_observations?: Json | null
          template_id: string
          updated_at?: number
          version?: number | null
        }
        Update: {
          adjusted_variable?: string | null
          assignee_id?: string | null
          assignee_type?: string | null
          attributes?: Json | null
          company_id?: string
          created_at?: number
          created_by?: string | null
          decision?: string | null
          delta?: Json | null
          embedding?: string | null
          guardrail_metrics?: Json | null
          hypothesis?: string | null
          id?: string
          input_data?: Json | null
          name?: string
          output_data?: Json | null
          parent_id?: string | null
          prediction?: Json | null
          result?: Json | null
          short_id?: string | null
          status?: string | null
          stock_observations?: Json | null
          template_id?: string
          updated_at?: number
          version?: number | null
        }
        Relationships: []
      }
      entity_history: {
        Row: {
          attribute_diff: Json | null
          changed_at: string | null
          changed_by: string | null
          company_id: string
          entity_id: string
          id: string
          new_status: string | null
          old_status: string | null
        }
        Insert: {
          attribute_diff?: Json | null
          changed_at?: string | null
          changed_by?: string | null
          company_id: string
          entity_id: string
          id: string
          new_status?: string | null
          old_status?: string | null
        }
        Update: {
          attribute_diff?: Json | null
          changed_at?: string | null
          changed_by?: string | null
          company_id?: string
          entity_id?: string
          id?: string
          new_status?: string | null
          old_status?: string | null
        }
        Relationships: []
      }
      entity_templates: {
        Row: {
          attribute_schema: Json | null
          color: string | null
          company_id: string
          config: Json | null
          created_at: number
          description: string | null
          has_guardrails: boolean | null
          icon: string | null
          id: string
          input_schema: Json | null
          lifecycle_states: Json | null
          name: string
          output_schema: Json | null
          requires_prediction: boolean | null
          slug: string
          updated_at: number
        }
        Insert: {
          attribute_schema?: Json | null
          color?: string | null
          company_id: string
          config?: Json | null
          created_at?: number
          description?: string | null
          has_guardrails?: boolean | null
          icon?: string | null
          id: string
          input_schema?: Json | null
          lifecycle_states?: Json | null
          name: string
          output_schema?: Json | null
          requires_prediction?: boolean | null
          slug: string
          updated_at?: number
        }
        Update: {
          attribute_schema?: Json | null
          color?: string | null
          company_id?: string
          config?: Json | null
          created_at?: number
          description?: string | null
          has_guardrails?: boolean | null
          icon?: string | null
          id?: string
          input_schema?: Json | null
          lifecycle_states?: Json | null
          name?: string
          output_schema?: Json | null
          requires_prediction?: boolean | null
          slug?: string
          updated_at?: number
        }
        Relationships: []
      }
      feedback_loop_templates: {
        Row: {
          available_actions: Json | null
          company_id: string
          config: Json | null
          created_at: number
          data_to_include: Json | null
          description: string | null
          evaluation_criteria: string | null
          id: string
          is_active: boolean | null
          loop_type: string | null
          min_confidence: number | null
          name: string
          observation: Json | null
          parent_id: string | null
          slug: string
          updated_at: number
          version: number | null
        }
        Insert: {
          available_actions?: Json | null
          company_id: string
          config?: Json | null
          created_at?: number
          data_to_include?: Json | null
          description?: string | null
          evaluation_criteria?: string | null
          id: string
          is_active?: boolean | null
          loop_type?: string | null
          min_confidence?: number | null
          name: string
          observation?: Json | null
          parent_id?: string | null
          slug: string
          updated_at?: number
          version?: number | null
        }
        Update: {
          available_actions?: Json | null
          company_id?: string
          config?: Json | null
          created_at?: number
          data_to_include?: Json | null
          description?: string | null
          evaluation_criteria?: string | null
          id?: string
          is_active?: boolean | null
          loop_type?: string | null
          min_confidence?: number | null
          name?: string
          observation?: Json | null
          parent_id?: string | null
          slug?: string
          updated_at?: number
          version?: number | null
        }
        Relationships: []
      }
      process_templates: {
        Row: {
          company_id: string
          config: Json | null
          created_at: number
          default_guardrails: Json | null
          description: string | null
          feedback_loops: Json | null
          id: string
          is_sop: boolean | null
          name: string
          parent_id: string | null
          performance: Json | null
          purpose: string | null
          required_certifications: Json | null
          slug: string
          sop_confidence: number | null
          steps: Json | null
          updated_at: number
          version: number | null
        }
        Insert: {
          company_id: string
          config?: Json | null
          created_at?: number
          default_guardrails?: Json | null
          description?: string | null
          feedback_loops?: Json | null
          id: string
          is_sop?: boolean | null
          name: string
          parent_id?: string | null
          performance?: Json | null
          purpose?: string | null
          required_certifications?: Json | null
          slug: string
          sop_confidence?: number | null
          steps?: Json | null
          updated_at?: number
          version?: number | null
        }
        Update: {
          company_id?: string
          config?: Json | null
          created_at?: number
          default_guardrails?: Json | null
          description?: string | null
          feedback_loops?: Json | null
          id?: string
          is_sop?: boolean | null
          name?: string
          parent_id?: string | null
          performance?: Json | null
          purpose?: string | null
          required_certifications?: Json | null
          slug?: string
          sop_confidence?: number | null
          steps?: Json | null
          updated_at?: number
          version?: number | null
        }
        Relationships: []
      }
      processes: {
        Row: {
          company_id: string
          completed_at: number | null
          completion_pct: number | null
          created_at: number
          current_step_id: string | null
          decision: string | null
          delta: Json | null
          handoff_notes: string | null
          hypothesis: string | null
          id: string
          name: string
          parent_entity_id: string | null
          prediction: Json | null
          result: Json | null
          started_at: number | null
          status: string | null
          step_state: Json | null
          template_id: string
          template_version: number
          updated_at: number
        }
        Insert: {
          company_id: string
          completed_at?: number | null
          completion_pct?: number | null
          created_at?: number
          current_step_id?: string | null
          decision?: string | null
          delta?: Json | null
          handoff_notes?: string | null
          hypothesis?: string | null
          id: string
          name: string
          parent_entity_id?: string | null
          prediction?: Json | null
          result?: Json | null
          started_at?: number | null
          status?: string | null
          step_state?: Json | null
          template_id: string
          template_version?: number
          updated_at?: number
        }
        Update: {
          company_id?: string
          completed_at?: number | null
          completion_pct?: number | null
          created_at?: number
          current_step_id?: string | null
          decision?: string | null
          delta?: Json | null
          handoff_notes?: string | null
          hypothesis?: string | null
          id?: string
          name?: string
          parent_entity_id?: string | null
          prediction?: Json | null
          result?: Json | null
          started_at?: number | null
          status?: string | null
          step_state?: Json | null
          template_id?: string
          template_version?: number
          updated_at?: number
        }
        Relationships: []
      }
      stocks_and_flows: {
        Row: {
          company_id: string
          created_at: number
          entity_id: string
          flows: Json | null
          id: string
          level: number | null
          period_end: string | null
          period_start: string | null
          source_ref: string | null
          source_type: string | null
          stock_name: string
          unit: string | null
        }
        Insert: {
          company_id: string
          created_at?: number
          entity_id: string
          flows?: Json | null
          id: string
          level?: number | null
          period_end?: string | null
          period_start?: string | null
          source_ref?: string | null
          source_type?: string | null
          stock_name: string
          unit?: string | null
        }
        Update: {
          company_id?: string
          created_at?: number
          entity_id?: string
          flows?: Json | null
          id?: string
          level?: number | null
          period_end?: string | null
          period_start?: string | null
          source_ref?: string | null
          source_type?: string | null
          stock_name?: string
          unit?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

export type Tables<
  T extends keyof Database["public"]["Tables"],
> = Database["public"]["Tables"][T]["Row"]

export type TablesInsert<
  T extends keyof Database["public"]["Tables"],
> = Database["public"]["Tables"][T]["Insert"]

export type TablesUpdate<
  T extends keyof Database["public"]["Tables"],
> = Database["public"]["Tables"][T]["Update"]
