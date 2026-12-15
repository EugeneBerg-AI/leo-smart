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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      appointment_changes: {
        Row: {
          actor_type: Database["public"]["Enums"]["actor_type"]
          appointment_id: string
          change_type: Database["public"]["Enums"]["change_type"]
          changed_by: string | null
          created_at: string
          id: string
          new_ends_at: string | null
          new_starts_at: string | null
          new_status: Database["public"]["Enums"]["appointment_status"] | null
          old_ends_at: string | null
          old_starts_at: string | null
          old_status: Database["public"]["Enums"]["appointment_status"] | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          actor_type: Database["public"]["Enums"]["actor_type"]
          appointment_id: string
          change_type: Database["public"]["Enums"]["change_type"]
          changed_by?: string | null
          created_at?: string
          id?: string
          new_ends_at?: string | null
          new_starts_at?: string | null
          new_status?: Database["public"]["Enums"]["appointment_status"] | null
          old_ends_at?: string | null
          old_starts_at?: string | null
          old_status?: Database["public"]["Enums"]["appointment_status"] | null
          reason?: string | null
        }
        Update: {
          actor_type?: Database["public"]["Enums"]["actor_type"]
          appointment_id?: string
          change_type?: Database["public"]["Enums"]["change_type"]
          changed_by?: string | null
          created_at?: string
          id?: string
          new_ends_at?: string | null
          new_starts_at?: string | null
          new_status?: Database["public"]["Enums"]["appointment_status"] | null
          old_ends_at?: string | null
          old_starts_at?: string | null
          old_status?: Database["public"]["Enums"]["appointment_status"] | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointment_changes_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_changes_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          calendar_event_id: string | null
          calendar_sync_status: string | null
          cancellation_reason: string | null
          cancelled_by: Database["public"]["Enums"]["cancelled_by"] | null
          client_id: string
          created_at: string
          created_by: string | null
          duration_min: number | null
          ends_at: string
          id: string
          inquiry_id: string | null
          note: string | null
          parent_appointment_id: string | null
          price_pln: number
          service_id: string
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calendar_event_id?: string | null
          calendar_sync_status?: string | null
          cancellation_reason?: string | null
          cancelled_by?: Database["public"]["Enums"]["cancelled_by"] | null
          client_id: string
          created_at?: string
          created_by?: string | null
          duration_min?: never
          ends_at: string
          id?: string
          inquiry_id?: string | null
          note?: string | null
          parent_appointment_id?: string | null
          price_pln: number
          service_id: string
          starts_at: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
        }
        Update: {
          calendar_event_id?: string | null
          calendar_sync_status?: string | null
          cancellation_reason?: string | null
          cancelled_by?: Database["public"]["Enums"]["cancelled_by"] | null
          client_id?: string
          created_at?: string
          created_by?: string | null
          duration_min?: never
          ends_at?: string
          id?: string
          inquiry_id?: string | null
          note?: string | null
          parent_appointment_id?: string | null
          price_pln?: number
          service_id?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_inquiry_id_fkey"
            columns: ["inquiry_id"]
            isOneToOne: false
            referencedRelation: "inquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_parent_appointment_id_fkey"
            columns: ["parent_appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      client_channels: {
        Row: {
          business_account_id: string | null
          channel_type: Database["public"]["Enums"]["channel_type"]
          client_id: string
          created_at: string
          id: string
          is_primary: boolean
          last_seen_at: string | null
          source: Database["public"]["Enums"]["record_source"]
          updated_at: string
          value_display: string
          value_normalized: string
        }
        ComputedFields: never
        Insert: {
          business_account_id?: string | null
          channel_type: Database["public"]["Enums"]["channel_type"]
          client_id: string
          created_at?: string
          id?: string
          is_primary?: boolean
          last_seen_at?: string | null
          source?: Database["public"]["Enums"]["record_source"]
          updated_at?: string
          value_display: string
          value_normalized: string
        }
        Update: {
          business_account_id?: string | null
          channel_type?: Database["public"]["Enums"]["channel_type"]
          client_id?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          last_seen_at?: string | null
          source?: Database["public"]["Enums"]["record_source"]
          updated_at?: string
          value_display?: string
          value_normalized?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_channels_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          created_at: string
          created_by: string | null
          first_name: string
          id: string
          last_activity_at: string
          last_name: string | null
          note: string | null
          possible_duplicate_of: string | null
          preferred_language: Database["public"]["Enums"]["lang"] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          first_name: string
          id?: string
          last_activity_at?: string
          last_name?: string | null
          note?: string | null
          possible_duplicate_of?: string | null
          preferred_language?: Database["public"]["Enums"]["lang"] | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          first_name?: string
          id?: string
          last_activity_at?: string
          last_name?: string | null
          note?: string | null
          possible_duplicate_of?: string | null
          preferred_language?: Database["public"]["Enums"]["lang"] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_possible_duplicate_of_fkey"
            columns: ["possible_duplicate_of"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      consents: {
        Row: {
          channel: Database["public"]["Enums"]["consent_channel"]
          client_id: string
          created_at: string
          evidence_inquiry_id: string | null
          evidence_note: string | null
          granted_at: string
          id: string
          legal_basis: string
          purpose: Database["public"]["Enums"]["consent_purpose"]
          recorded_by: string | null
          status: Database["public"]["Enums"]["consent_status"]
          text_version: string
          updated_at: string
          withdrawn_at: string | null
        }
        ComputedFields: never
        Insert: {
          channel: Database["public"]["Enums"]["consent_channel"]
          client_id: string
          created_at?: string
          evidence_inquiry_id?: string | null
          evidence_note?: string | null
          granted_at?: string
          id?: string
          legal_basis?: string
          purpose: Database["public"]["Enums"]["consent_purpose"]
          recorded_by?: string | null
          status?: Database["public"]["Enums"]["consent_status"]
          text_version: string
          updated_at?: string
          withdrawn_at?: string | null
        }
        Update: {
          channel?: Database["public"]["Enums"]["consent_channel"]
          client_id?: string
          created_at?: string
          evidence_inquiry_id?: string | null
          evidence_note?: string | null
          granted_at?: string
          id?: string
          legal_basis?: string
          purpose?: Database["public"]["Enums"]["consent_purpose"]
          recorded_by?: string | null
          status?: Database["public"]["Enums"]["consent_status"]
          text_version?: string
          updated_at?: string
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consents_evidence_inquiry_id_fkey"
            columns: ["evidence_inquiry_id"]
            isOneToOne: false
            referencedRelation: "inquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consents_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      inquiries: {
        Row: {
          client_id: string
          created_at: string
          created_by: string | null
          id: string
          idempotency_key: string | null
          intent: Database["public"]["Enums"]["inquiry_intent"]
          lost_note: string | null
          lost_reason: Database["public"]["Enums"]["lost_reason"] | null
          message: string | null
          next_action_at: string | null
          next_action_note: string | null
          preferred_time_note: string | null
          privacy_notice_version: string | null
          service_id: string | null
          source: Database["public"]["Enums"]["inquiry_source"]
          status: Database["public"]["Enums"]["inquiry_status"]
          updated_at: string
          urgency: Database["public"]["Enums"]["inquiry_urgency"]
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          idempotency_key?: string | null
          intent?: Database["public"]["Enums"]["inquiry_intent"]
          lost_note?: string | null
          lost_reason?: Database["public"]["Enums"]["lost_reason"] | null
          message?: string | null
          next_action_at?: string | null
          next_action_note?: string | null
          preferred_time_note?: string | null
          privacy_notice_version?: string | null
          service_id?: string | null
          source: Database["public"]["Enums"]["inquiry_source"]
          status?: Database["public"]["Enums"]["inquiry_status"]
          updated_at?: string
          urgency?: Database["public"]["Enums"]["inquiry_urgency"]
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          idempotency_key?: string | null
          intent?: Database["public"]["Enums"]["inquiry_intent"]
          lost_note?: string | null
          lost_reason?: Database["public"]["Enums"]["lost_reason"] | null
          message?: string | null
          next_action_at?: string | null
          next_action_note?: string | null
          preferred_time_note?: string | null
          privacy_notice_version?: string | null
          service_id?: string | null
          source?: Database["public"]["Enums"]["inquiry_source"]
          status?: Database["public"]["Enums"]["inquiry_status"]
          updated_at?: string
          urgency?: Database["public"]["Enums"]["inquiry_urgency"]
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inquiries_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          active: boolean
          code: string
          correction_from_days: number | null
          correction_to_days: number | null
          created_at: string
          duration_min: number
          id: string
          name_pl: string
          name_ru: string
          name_uk: string
          price_pln: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          correction_from_days?: number | null
          correction_to_days?: number | null
          created_at?: string
          duration_min: number
          id?: string
          name_pl: string
          name_ru: string
          name_uk: string
          price_pln: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          correction_from_days?: number | null
          correction_to_days?: number | null
          created_at?: string
          duration_min?: number
          id?: string
          name_pl?: string
          name_ru?: string
          name_uk?: string
          price_pln?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      calendar_appointments: {
        Args: { p_days?: number; p_from: string }
        Returns: {
          client_id: string
          duration_min: number
          ends_at: string
          first_name: string
          id: string
          inquiry_id: string
          last_name: string
          local_date: string
          local_end: string
          local_start: string
          note: string
          price_pln: number
          service_id: string
          service_pl: string
          service_ru: string
          service_uk: string
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
        }[]
      }
      cancel_appointment: {
        Args: {
          p_actor?: Database["public"]["Enums"]["actor_type"]
          p_appointment_id: string
          p_cancelled_by: Database["public"]["Enums"]["cancelled_by"]
          p_reason: string
        }
        Returns: undefined
      }
      create_appointment: {
        Args: {
          p_actor?: Database["public"]["Enums"]["actor_type"]
          p_client_id: string
          p_date: string
          p_duration_min?: number
          p_inquiry_id?: string
          p_note?: string
          p_price_pln?: number
          p_service_id: string
          p_time: string
        }
        Returns: string
      }
      create_client: {
        Args: {
          p_channels?: Json
          p_first_name: string
          p_inquiry_source?: Database["public"]["Enums"]["inquiry_source"]
          p_inquiry_status?: Database["public"]["Enums"]["inquiry_status"]
          p_last_name?: string
          p_message?: string
          p_next_action_at?: string
          p_next_action_note?: string
          p_note?: string
          p_preferred_language?: Database["public"]["Enums"]["lang"]
          p_service_id?: string
        }
        Returns: string
      }
      find_possible_duplicates: {
        Args: {
          p_exclude_client?: string
          p_phones?: string[]
          p_urls?: string[]
        }
        Returns: {
          channel_type: Database["public"]["Enums"]["channel_type"]
          client_id: string
          first_name: string
          last_name: string
          value_display: string
        }[]
      }
      health_check: { Args: Record<PropertyKey, never>; Returns: string }
      reschedule_appointment: {
        Args: {
          p_actor?: Database["public"]["Enums"]["actor_type"]
          p_appointment_id: string
          p_date: string
          p_duration_min?: number
          p_reason?: string
          p_time: string
        }
        Returns: undefined
      }
      search_clients: {
        Args: {
          p_limit?: number
          p_query?: string
          p_source?: Database["public"]["Enums"]["inquiry_source"]
          p_status?: Database["public"]["Enums"]["inquiry_status"]
        }
        Returns: {
          first_name: string
          id: string
          inquiry_created_at: string
          inquiry_id: string
          inquiry_source: Database["public"]["Enums"]["inquiry_source"]
          inquiry_status: Database["public"]["Enums"]["inquiry_status"]
          last_activity_at: string
          last_name: string
          next_action_at: string
          next_action_note: string
          possible_duplicate_of: string
          preferred_language: Database["public"]["Enums"]["lang"]
          primary_phone: string
        }[]
      }
      set_appointment_outcome: {
        Args: {
          p_actor?: Database["public"]["Enums"]["actor_type"]
          p_appointment_id: string
          p_status: Database["public"]["Enums"]["appointment_status"]
        }
        Returns: undefined
      }
      set_inquiry_next_action: {
        Args: { p_date: string; p_inquiry_id: string; p_note?: string }
        Returns: undefined
      }
      set_inquiry_status: {
        Args: {
          p_inquiry_id: string
          p_lost_reason?: Database["public"]["Enums"]["lost_reason"]
          p_status: Database["public"]["Enums"]["inquiry_status"]
        }
        Returns: undefined
      }
      submit_inquiry: {
        Args: {
          p_consent_text_version?: string
          p_first_name: string
          p_idempotency_key: string
          p_instagram_url?: string
          p_language: Database["public"]["Enums"]["lang"]
          p_marketing_consent?: boolean
          p_message?: string
          p_phone: string
          p_preferred_time_note?: string
          p_privacy_notice_version: string
          p_service_id?: string
          p_utm_campaign?: string
          p_utm_medium?: string
          p_utm_source?: string
        }
        Returns: {
          client_id: string
          inquiry_id: string
          is_new: boolean
        }[]
      }
      today_inquiries: {
        Args: Record<PropertyKey, never>
        Returns: {
          action_due: boolean
          action_overdue: boolean
          client_id: string
          created_at: string
          first_name: string
          id: string
          last_name: string
          message_preview: string
          needs_reply: boolean
          next_action_date: string
          next_action_note: string
          service_pl: string
          service_ru: string
          service_uk: string
          source: Database["public"]["Enums"]["inquiry_source"]
          status: Database["public"]["Enums"]["inquiry_status"]
        }[]
      }
      unmarked_appointments: {
        Args: { p_limit?: number }
        Returns: {
          client_id: string
          duration_min: number
          ends_at: string
          first_name: string
          id: string
          last_name: string
          local_date: string
          local_end: string
          local_start: string
          service_id: string
          service_pl: string
          service_ru: string
          service_uk: string
          starts_at: string
        }[]
      }
      update_client: {
        Args: {
          p_channels?: Json
          p_client_id: string
          p_first_name: string
          p_last_name?: string
          p_note?: string
          p_preferred_language?: Database["public"]["Enums"]["lang"]
        }
        Returns: undefined
      }
    }
    Enums: {
      actor_type: "user" | "ai" | "integration" | "system"
      app_role: "owner" | "admin"
      appointment_status: "scheduled" | "completed" | "cancelled" | "no_show"
      cancelled_by: "client" | "studio"
      change_type: "created" | "rescheduled" | "status_changed"
      channel_type:
        | "phone"
        | "email"
        | "instagram_profile_url"
        | "facebook_profile_url"
        | "instagram_scoped_id"
        | "messenger_psid"
      consent_channel:
        | "web_form"
        | "chat"
        | "messenger"
        | "instagram"
        | "manual"
      consent_purpose: "marketing" | "portfolio_photo" | "assessment_photo"
      consent_status: "granted" | "withdrawn"
      inquiry_intent:
        | "price_question"
        | "booking_request"
        | "reschedule"
        | "cancellation"
        | "aftercare"
        | "complaint"
        | "old_pmu_assessment"
        | "other"
      inquiry_source:
        | "facebook_group"
        | "facebook_page"
        | "messenger"
        | "instagram"
        | "website"
        | "phone"
        | "referral"
        | "other"
      inquiry_status:
        | "new"
        | "awaiting_client"
        | "awaiting_irina"
        | "follow_up_due"
        | "booked"
        | "closed"
        | "lost"
      inquiry_urgency: "normal" | "urgent" | "safety_or_complaint"
      lang: "pl" | "uk" | "ru" | "en"
      lost_reason:
        | "price"
        | "no_reply"
        | "chose_other"
        | "timing"
        | "not_suitable"
        | "other"
      record_source: "manual" | "web_form" | "chat" | "meta_webhook" | "import"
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
      actor_type: ["user", "ai", "integration", "system"],
      app_role: ["owner", "admin"],
      appointment_status: ["scheduled", "completed", "cancelled", "no_show"],
      cancelled_by: ["client", "studio"],
      change_type: ["created", "rescheduled", "status_changed"],
      channel_type: [
        "phone",
        "email",
        "instagram_profile_url",
        "facebook_profile_url",
        "instagram_scoped_id",
        "messenger_psid",
      ],
      consent_channel: ["web_form", "chat", "messenger", "instagram", "manual"],
      consent_purpose: ["marketing", "portfolio_photo", "assessment_photo"],
      consent_status: ["granted", "withdrawn"],
      inquiry_intent: [
        "price_question",
        "booking_request",
        "reschedule",
        "cancellation",
        "aftercare",
        "complaint",
        "old_pmu_assessment",
        "other",
      ],
      inquiry_source: [
        "facebook_group",
        "facebook_page",
        "messenger",
        "instagram",
        "website",
        "phone",
        "referral",
        "other",
      ],
      inquiry_status: [
        "new",
        "awaiting_client",
        "awaiting_irina",
        "follow_up_due",
        "booked",
        "closed",
        "lost",
      ],
      inquiry_urgency: ["normal", "urgent", "safety_or_complaint"],
      lang: ["pl", "uk", "ru", "en"],
      lost_reason: [
        "price",
        "no_reply",
        "chose_other",
        "timing",
        "not_suitable",
        "other",
      ],
      record_source: ["manual", "web_form", "chat", "meta_webhook", "import"],
    },
  },
} as const
