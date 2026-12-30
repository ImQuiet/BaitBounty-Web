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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      badges: {
        Row: {
          created_at: string
          event_id: string
          id: string
          place: number
          ranking: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          place: number
          ranking: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          place?: number
          ranking?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "badges_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      baitcoin_ledger: {
        Row: {
          amount: number
          created_at: string
          event_id: string | null
          id: string
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          event_id?: string | null
          id?: string
          reason?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          event_id?: string | null
          id?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "baitcoin_ledger_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      bans: {
        Row: {
          created_at: string
          created_by: string | null
          duration: string
          ends_at: string | null
          id: string
          reason: string
          report_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          duration: string
          ends_at?: string | null
          id?: string
          reason?: string
          report_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          duration?: string
          ends_at?: string | null
          id?: string
          reason?: string
          report_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bans_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id?: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: []
      }
      catches: {
        Row: {
          created_at: string
          event_id: string
          id: string
          length_cm: number
          photo_path: string | null
          proof_path: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          species_id: string | null
          species_name: string
          status: string
          user_id: string
          weight_kg: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          length_cm: number
          photo_path?: string | null
          proof_path?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          species_id?: string | null
          species_name?: string
          status?: string
          user_id?: string
          weight_kg: number
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          length_cm?: number
          photo_path?: string | null
          proof_path?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          species_id?: string | null
          species_name?: string
          status?: string
          user_id?: string
          weight_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "catches_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catches_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      event_participants: {
        Row: {
          event_id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          joined_at?: string
          user_id?: string
        }
        Update: {
          event_id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_participants_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_species: {
        Row: {
          event_id: string
          species_id: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          species_id: string
        }
        Update: {
          event_id?: string
          species_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_species_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_species_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          any_species: boolean
          country_code: string
          created_at: string
          description: string
          duration_days: number
          ends_at: string
          host_id: string
          host_rules_accepted_at: string | null
          id: string
          latitude: number
          location_name: string
          longitude: number
          region_name: string
          scope: string
          settled_at: string | null
          started_at: string | null
          starts_at: string
          title: string
          water: string
        }
        ComputedFields: never
        Insert: {
          any_species?: boolean
          country_code?: string
          created_at?: string
          description?: string
          duration_days?: number
          ends_at: string
          host_id?: string
          host_rules_accepted_at?: string | null
          id?: string
          latitude: number
          location_name?: string
          longitude: number
          region_name?: string
          scope?: string
          settled_at?: string | null
          started_at?: string | null
          starts_at?: string
          title: string
          water?: string
        }
        Update: {
          any_species?: boolean
          country_code?: string
          created_at?: string
          description?: string
          duration_days?: number
          ends_at?: string
          host_id?: string
          host_rules_accepted_at?: string | null
          id?: string
          latitude?: number
          location_name?: string
          longitude?: number
          region_name?: string
          scope?: string
          settled_at?: string | null
          started_at?: string | null
          starts_at?: string
          title?: string
          water?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          about: string
          avatar_path: string | null
          country_code: string
          created_at: string
          display_name: string
          equipment: string
          favorite_fish: string
          favorite_spots: string
          is_sample: boolean
          sponsors: string
          updated_at: string
          user_code: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          about?: string
          avatar_path?: string | null
          country_code?: string
          created_at?: string
          display_name?: string
          equipment?: string
          favorite_fish?: string
          favorite_spots?: string
          is_sample?: boolean
          sponsors?: string
          updated_at?: string
          user_code?: string | null
          user_id: string
        }
        Update: {
          about?: string
          avatar_path?: string | null
          country_code?: string
          created_at?: string
          display_name?: string
          equipment?: string
          favorite_fish?: string
          favorite_spots?: string
          is_sample?: boolean
          sponsors?: string
          updated_at?: string
          user_code?: string | null
          user_id?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          catch_id: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision: string
          event_id: string | null
          host_id: string | null
          id: string
          reason: string
          reported_user_id: string
          reporter_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          catch_id?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision?: string
          event_id?: string | null
          host_id?: string | null
          id?: string
          reason?: string
          reported_user_id: string
          reporter_id?: string
          status?: string
        }
        Update: {
          catch_id?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision?: string
          event_id?: string | null
          host_id?: string | null
          id?: string
          reason?: string
          reported_user_id?: string
          reporter_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_catch_id_fkey"
            columns: ["catch_id"]
            isOneToOne: false
            referencedRelation: "catches"
            referencedColumns: ["id"]
          },
        ]
      }
      species: {
        Row: {
          bait_tips: string
          common_name: string
          description: string
          habitat: string
          id: string
          image_url: string | null
          scientific_name: string
          typical_length_cm: number | null
          typical_weight_kg: number | null
          water: string
        }
        ComputedFields: never
        Insert: {
          bait_tips?: string
          common_name: string
          description?: string
          habitat?: string
          id?: string
          image_url?: string | null
          scientific_name?: string
          typical_length_cm?: number | null
          typical_weight_kg?: number | null
          water?: string
        }
        Update: {
          bait_tips?: string
          common_name?: string
          description?: string
          habitat?: string
          id?: string
          image_url?: string | null
          scientific_name?: string
          typical_length_cm?: number | null
          typical_weight_kg?: number | null
          water?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          is_creator: boolean
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_creator?: boolean
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          is_creator?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      account_rank: { Args: { p_user_id: string }; Returns: number }
      admin_lift_suspension: { Args: { p_user_id: string }; Returns: number }
      admin_set_role: {
        Args: { p_role: string; p_user_id: string }
        Returns: boolean
      }
      admin_suspend: {
        Args: { p_duration: string; p_user_id: string }
        Returns: boolean
      }
      angler_leaderboard: {
        Args: { p_country?: string; p_limit?: number }
        Returns: {
          avatar_path: string
          baitcoin: number
          best_length_cm: number
          best_weight_kg: number
          catch_count: number
          country_code: string
          display_name: string
          user_id: string
        }[]
      }
      angler_ranking: {
        Args: { p_country?: string; p_limit?: number; p_sort?: string }
        Returns: {
          avatar_path: string
          best_weight_kg: number
          catch_count: number
          country_code: string
          display_name: string
          user_id: string
          wins: number
        }[]
      }
      angler_stats: {
        Args: { p_user_id: string }
        Returns: {
          catch_count: number
          freshwater: number
          saltwater: number
          total_kg: number
          tournaments: number
        }[]
      }
      baitcoin_balance: { Args: { p_user_id: string }; Returns: number }
      decide_report: {
        Args: { p_duration: string; p_report_id: string; p_target: string }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      my_staff_rank: { Args: Record<PropertyKey, never>; Returns: number }
      review_catch: {
        Args: { p_approve: boolean; p_catch_id: string }
        Returns: boolean
      }
      settle_event: { Args: { p_event_id: string }; Returns: boolean }
      staff_guard: {
        Args: { p_new_rank?: number; p_target: string }
        Returns: number
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
