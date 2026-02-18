export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      build_runs: {
        Row: {
          company_id: string
          completed_at: number | null
          config: Json | null
          created_at: number
          id: string
          mode: string
          output: string | null
          started_at: number
          status: string
          tasks_spawned: number | null
          updated_at: number
        }
        Insert: {
          company_id: string
          completed_at?: number | null
          config?: Json | null
          created_at?: number
          id: string
          mode: string
          output?: string | null
          started_at: number
          status?: string
          tasks_spawned?: number | null
          updated_at?: number
        }
        Update: {
          company_id?: string
          completed_at?: number | null
          config?: Json | null
          created_at?: number
          id?: string
          mode?: string
          output?: string | null
          started_at?: number
          status?: string
          tasks_spawned?: number | null
          updated_at?: number
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          company_id: string
          content: string
          created_at: number
          id: string
          metadata: Json | null
          role: string
          session_id: string
        }
        Insert: {
          company_id: string
          content: string
          created_at?: number
          id: string
          metadata?: Json | null
          role: string
          session_id: string
        }
        Update: {
          company_id?: string
          content?: string
          created_at?: number
          id?: string
          metadata?: Json | null
          role?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_sessions: {
        Row: {
          company_id: string
          context: Json | null
          created_at: number
          id: string
          title: string
          updated_at: number
        }
        Insert: {
          company_id: string
          context?: Json | null
          created_at?: number
          id: string
          title?: string
          updated_at?: number
        }
        Update: {
          company_id?: string
          context?: Json | null
          created_at?: number
          id?: string
          title?: string
          updated_at?: number
        }
        Relationships: []
      }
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
        Relationships: [
          {
            foreignKeyName: "edges_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edges_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "project_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edges_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edges_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "project_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edges_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "edge_templates"
            referencedColumns: ["id"]
          },
        ]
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
        Relationships: [
          {
            foreignKeyName: "entities_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entities_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "project_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entities_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "entity_templates"
            referencedColumns: ["id"]
          },
        ]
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
        Relationships: [
          {
            foreignKeyName: "feedback_loop_templates_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "feedback_loop_templates"
            referencedColumns: ["id"]
          },
        ]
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
        Relationships: [
          {
            foreignKeyName: "process_templates_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "process_templates"
            referencedColumns: ["id"]
          },
        ]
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
        Relationships: [
          {
            foreignKeyName: "processes_parent_entity_id_fkey"
            columns: ["parent_entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "processes_parent_entity_id_fkey"
            columns: ["parent_entity_id"]
            isOneToOne: false
            referencedRelation: "project_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "processes_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "process_templates"
            referencedColumns: ["id"]
          },
        ]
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
        Relationships: [
          {
            foreignKeyName: "stocks_and_flows_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stocks_and_flows_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "project_entities"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      project_edges: {
        Row: {
          attributes: Json | null
          company_id: string | null
          created_at: number | null
          id: string | null
          project_id: string | null
          sort_order: number | null
          source_id: string | null
          status: string | null
          target_id: string | null
          template_id: string | null
          updated_at: number | null
        }
        Relationships: [
          {
            foreignKeyName: "edges_source_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edges_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edges_source_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edges_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "project_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edges_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edges_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "project_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edges_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "edge_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      project_entities: {
        Row: {
          adjusted_variable: string | null
          assignee_id: string | null
          assignee_type: string | null
          attributes: Json | null
          company_id: string | null
          created_at: number | null
          created_by: string | null
          decision: string | null
          delta: Json | null
          embedding: string | null
          guardrail_metrics: Json | null
          hypothesis: string | null
          id: string | null
          input_data: Json | null
          name: string | null
          output_data: Json | null
          parent_id: string | null
          prediction: Json | null
          project_id: string | null
          result: Json | null
          short_id: string | null
          status: string | null
          stock_observations: Json | null
          template_id: string | null
          updated_at: number | null
          version: number | null
        }
        Relationships: [
          {
            foreignKeyName: "edges_source_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edges_source_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entities_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entities_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "project_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entities_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "entity_templates"
            referencedColumns: ["id"]
          },
        ]
      }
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

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
