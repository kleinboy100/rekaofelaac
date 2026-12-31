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
      delivery_events: {
        Row: {
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          event_type: Database["public"]["Enums"]["delivery_event_type"]
          id: string
          order_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type: Database["public"]["Enums"]["delivery_event_type"]
          id?: string
          order_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type?: Database["public"]["Enums"]["delivery_event_type"]
          id?: string
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_quotes: {
        Row: {
          address: string
          created_at: string
          customer_id: string
          distance_meters: number
          expires_at: string
          fee: number
          id: string
          latitude: number
          longitude: number
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          customer_id: string
          distance_meters: number
          expires_at: string
          fee: number
          id?: string
          latitude: number
          longitude: number
          used_at?: string | null
        }
        Update: {
          address?: string
          created_at?: string
          customer_id?: string
          distance_meters?: number
          expires_at?: string
          fee?: number
          id?: string
          latitude?: number
          longitude?: number
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_quotes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_zones: {
        Row: {
          created_at: string
          display_order: number
          fee: number
          id: string
          is_active: boolean
          name: string
          search_terms: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          fee: number
          id?: string
          is_active?: boolean
          name: string
          search_terms?: string[]
        }
        Update: {
          created_at?: string
          display_order?: number
          fee?: number
          id?: string
          is_active?: boolean
          name?: string
          search_terms?: string[]
        }
        Relationships: []
      }
      driver_invites: {
        Row: {
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          created_by: string
          email: string
          expires_at: string
          id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          created_by: string
          email: string
          expires_at: string
          id?: string
          token_hash: string
        }
        Update: {
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          created_by?: string
          email?: string
          expires_at?: string
          id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_invites_claimed_by_fkey"
            columns: ["claimed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_categories: {
        Row: {
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      menu_items: {
        Row: {
          category_id: string
          created_at: string
          description: string
          display_order: number
          id: string
          image_path: string | null
          is_available: boolean
          is_featured: boolean
          name: string
          price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          image_path?: string | null
          is_available?: boolean
          is_featured?: boolean
          name: string
          price: number
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          image_path?: string | null
          is_available?: boolean
          is_featured?: boolean
          name?: string
          price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_settings: {
        Row: {
          delivery_fee: number
          id: boolean
          initial_admin_email: string
        }
        ComputedFields: never
        Insert: {
          delivery_fee?: number
          id?: boolean
          initial_admin_email: string
        }
        Update: {
          delivery_fee?: number
          id?: boolean
          initial_admin_email?: string
        }
        Relationships: []
      }
      order_alerts: {
        Row: {
          attended_at: string | null
          created_at: string
          id: string
          kind: string
          order_id: string
          order_status: Database["public"]["Enums"]["order_status"]
          recipient_id: string
        }
        ComputedFields: never
        Insert: {
          attended_at?: string | null
          created_at?: string
          id?: string
          kind: string
          order_id: string
          order_status: Database["public"]["Enums"]["order_status"]
          recipient_id: string
        }
        Update: {
          attended_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          order_id?: string
          order_status?: Database["public"]["Enums"]["order_status"]
          recipient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_alerts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_alerts_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          item_description: string
          item_name: string
          line_total: number
          menu_item_id: string | null
          order_id: string
          quantity: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_description?: string
          item_name: string
          line_total: number
          menu_item_id?: string | null
          order_id: string
          quantity: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          item_description?: string
          item_name?: string
          line_total?: number
          menu_item_id?: string | null
          order_id?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          order_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          order_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          order_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_messages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_service_guard: {
        Row: {
          id: boolean
          secret_hash: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          secret_hash: string
        }
        Update: {
          id?: boolean
          secret_hash?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          assigned_driver_id: string | null
          created_at: string
          customer_id: string
          customer_received_at: string | null
          delivery_address: string | null
          delivery_area: string | null
          delivery_distance_meters: number | null
          delivery_fee: number
          delivery_instructions: string
          delivery_latitude: number | null
          delivery_longitude: number | null
          fulfillment: Database["public"]["Enums"]["fulfillment_method"]
          id: string
          online_payment_status: string
          payment_provider: string
          picked_up_at: string | null
          recipient_name: string
          recipient_phone: string
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
          yoco_checkout_id: string | null
          yoco_redirect_url: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_driver_id?: string | null
          created_at?: string
          customer_id: string
          customer_received_at?: string | null
          delivery_address?: string | null
          delivery_area?: string | null
          delivery_distance_meters?: number | null
          delivery_fee?: number
          delivery_instructions?: string
          delivery_latitude?: number | null
          delivery_longitude?: number | null
          fulfillment: Database["public"]["Enums"]["fulfillment_method"]
          id?: string
          online_payment_status?: string
          payment_provider?: string
          picked_up_at?: string | null
          recipient_name: string
          recipient_phone: string
          status?: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at?: string
          yoco_checkout_id?: string | null
          yoco_redirect_url?: string | null
        }
        Update: {
          assigned_driver_id?: string | null
          created_at?: string
          customer_id?: string
          customer_received_at?: string | null
          delivery_address?: string | null
          delivery_area?: string | null
          delivery_distance_meters?: number | null
          delivery_fee?: number
          delivery_instructions?: string
          delivery_latitude?: number | null
          delivery_longitude?: number | null
          fulfillment?: Database["public"]["Enums"]["fulfillment_method"]
          id?: string
          online_payment_status?: string
          payment_provider?: string
          picked_up_at?: string | null
          recipient_name?: string
          recipient_phone?: string
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
          yoco_checkout_id?: string | null
          yoco_redirect_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_assigned_driver_id_fkey"
            columns: ["assigned_driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_transactions: {
        Row: {
          amount: number
          collected_by: string | null
          created_at: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          order_id: string
          paid_at: string | null
          status: Database["public"]["Enums"]["payment_status"]
        }
        ComputedFields: never
        Insert: {
          amount: number
          collected_by?: string | null
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          order_id: string
          paid_at?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
        }
        Update: {
          amount?: number
          collected_by?: string | null
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          order_id?: string
          paid_at?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_collected_by_fkey"
            columns: ["collected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_transactions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          id: string
          phone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      reservations: {
        Row: {
          created_at: string
          customer_id: string
          guest_count: number
          id: string
          notes: string
          requested_at: string
          status: Database["public"]["Enums"]["reservation_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          guest_count: number
          id?: string
          notes?: string
          requested_at: string
          status?: Database["public"]["Enums"]["reservation_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          guest_count?: number
          id?: string
          notes?: string
          requested_at?: string
          status?: Database["public"]["Enums"]["reservation_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_integrations: {
        Row: {
          id: boolean
          latitude: number | null
          longitude: number | null
          restaurant_address: string
          updated_at: string
          webhook_ciphertext: string | null
          webhook_url: string | null
          yoco_ciphertext: string | null
          yoco_mode: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          latitude?: number | null
          longitude?: number | null
          restaurant_address?: string
          updated_at?: string
          webhook_ciphertext?: string | null
          webhook_url?: string | null
          yoco_ciphertext?: string | null
          yoco_mode?: string | null
        }
        Update: {
          id?: boolean
          latitude?: number | null
          longitude?: number | null
          restaurant_address?: string
          updated_at?: string
          webhook_ciphertext?: string | null
          webhook_url?: string | null
          yoco_ciphertext?: string | null
          yoco_mode?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      yoco_events: {
        Row: {
          checkout_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          checkout_id: string
          created_at?: string
          id: string
        }
        Update: {
          checkout_id?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assign_delivery_driver: {
        Args: { p_driver_id: string; p_order_id: string }
        Returns: boolean
      }
      assign_staff_role: {
        Args: {
          p_email: string
          p_role: Database["public"]["Enums"]["app_role"]
        }
        Returns: boolean
      }
      claim_initial_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      confirm_yoco_payment: {
        Args: {
          p_amount: number
          p_checkout_id: string
          p_event_id: string
          p_mode: string
          p_secret: string
        }
        Returns: boolean
      }
      create_customer_order:
        | {
            Args: {
              p_delivery_address?: string
              p_delivery_instructions?: string
              p_fulfillment: string
              p_items: Json
              p_recipient_name: string
              p_recipient_phone: string
            }
            Returns: string
          }
        | {
            Args: {
              p_delivery_address: string
              p_delivery_area: string
              p_delivery_instructions: string
              p_fulfillment: string
              p_items: Json
              p_recipient_name: string
              p_recipient_phone: string
            }
            Returns: string
          }
      create_distance_order: {
        Args: {
          p_delivery_instructions: string
          p_fulfillment: string
          p_items: Json
          p_payment_provider: string
          p_quote_id: string
          p_recipient_name: string
          p_recipient_phone: string
        }
        Returns: string
      }
      create_driver_invite: {
        Args: { p_email: string; p_token_hash: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff_manager: { Args: Record<PropertyKey, never>; Returns: boolean }
      issue_delivery_quote: {
        Args: {
          p_address: string
          p_distance_meters: number
          p_latitude: number
          p_longitude: number
          p_secret: string
        }
        Returns: {
          address: string
          created_at: string
          customer_id: string
          distance_meters: number
          expires_at: string
          fee: number
          id: string
          latitude: number
          longitude: number
          used_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "delivery_quotes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      online_payments_available: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      read_shop_integration: {
        Args: { p_secret: string }
        Returns: {
          id: boolean
          latitude: number | null
          longitude: number | null
          restaurant_address: string
          updated_at: string
          webhook_ciphertext: string | null
          webhook_url: string | null
          yoco_ciphertext: string | null
          yoco_mode: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "shop_integrations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      redeem_driver_invite: { Args: { p_token_hash: string }; Returns: boolean }
      save_yoco_checkout: {
        Args: {
          p_checkout_id: string
          p_order_id: string
          p_redirect_url: string
          p_secret: string
        }
        Returns: boolean
      }
      transition_order: {
        Args: {
          p_next_status: Database["public"]["Enums"]["order_status"]
          p_order_id: string
        }
        Returns: boolean
      }
      verify_order_service: { Args: { p_secret: string }; Returns: boolean }
    }
    Enums: {
      app_role: "customer" | "driver" | "admin"
      delivery_event_type:
        | "order_placed"
        | "status_changed"
        | "driver_assigned"
        | "picked_up"
        | "delivered"
        | "cancelled"
      fulfillment_method: "delivery" | "collection"
      order_status:
        | "pending"
        | "confirmed"
        | "preparing"
        | "ready"
        | "assigned"
        | "picked_up"
        | "delivered"
        | "cancelled"
      payment_method: "cash_on_delivery" | "yoco"
      payment_status: "awaiting_collection" | "collected" | "pending" | "paid"
      reservation_status: "pending" | "confirmed" | "cancelled" | "fulfilled"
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
      app_role: ["customer", "driver", "admin"],
      delivery_event_type: [
        "order_placed",
        "status_changed",
        "driver_assigned",
        "picked_up",
        "delivered",
        "cancelled",
      ],
      fulfillment_method: ["delivery", "collection"],
      order_status: [
        "pending",
        "confirmed",
        "preparing",
        "ready",
        "assigned",
        "picked_up",
        "delivered",
        "cancelled",
      ],
      payment_method: ["cash_on_delivery", "yoco"],
      payment_status: ["awaiting_collection", "collected", "pending", "paid"],
      reservation_status: ["pending", "confirmed", "cancelled", "fulfilled"],
    },
  },
} as const
