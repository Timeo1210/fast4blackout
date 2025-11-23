export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Array<Json>

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '12.2.12 (cd3cf9e)'
  }
  public: {
    Tables: {
      albums: {
        Row: {
          album_url: string
          created_at: string | null
          description: string | null
          id: number
          name: string
          updated_at: string
        }
        Insert: {
          album_url: string
          created_at?: string | null
          description?: string | null
          id?: number
          name: string
          updated_at?: string
        }
        Update: {
          album_url?: string
          created_at?: string | null
          description?: string | null
          id?: number
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      faces: {
        Row: {
          created_at: string | null
          face_vector: string
          facial_area: Json
          id: number
        }
        Insert: {
          created_at?: string | null
          face_vector: string
          facial_area: Json
          id?: number
        }
        Update: {
          created_at?: string | null
          face_vector?: string
          facial_area?: Json
          id?: number
        }
        Relationships: []
      }
      fb_accounts: {
        Row: {
          cookies_json: Json
          cooldown_until: string | null
          created_at: string
          enabled: boolean
          id: string
          max_per_hour: number
          min_gap_seconds: number
          name: string
        }
        Insert: {
          cookies_json: Json
          cooldown_until?: string | null
          created_at?: string
          enabled?: boolean
          id?: string
          max_per_hour?: number
          min_gap_seconds?: number
          name: string
        }
        Update: {
          cookies_json?: Json
          cooldown_until?: string | null
          created_at?: string
          enabled?: boolean
          id?: string
          max_per_hour?: number
          min_gap_seconds?: number
          name?: string
        }
        Relationships: []
      }
      images: {
        Row: {
          album_id: number
          created_at: string | null
          face_count: number | null
          id: number
          image_url: string
          minio_key: string | null
        }
        Insert: {
          album_id: number
          created_at?: string | null
          face_count?: number | null
          id?: number
          image_url: string
          minio_key?: string | null
        }
        Update: {
          album_id?: number
          created_at?: string | null
          face_count?: number | null
          id?: number
          image_url?: string
          minio_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'images_album_id_fkey'
            columns: ['album_id']
            isOneToOne: false
            referencedRelation: 'albums'
            referencedColumns: ['id']
          },
        ]
      }
      images_faces: {
        Row: {
          created_at: string | null
          face_id: number
          id: number
          image_id: number
        }
        Insert: {
          created_at?: string | null
          face_id: number
          id?: number
          image_id: number
        }
        Update: {
          created_at?: string | null
          face_id?: number
          id?: number
          image_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'images_faces_face_id_fkey'
            columns: ['face_id']
            isOneToOne: false
            referencedRelation: 'faces'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'images_faces_image_id_fkey'
            columns: ['image_id']
            isOneToOne: false
            referencedRelation: 'images'
            referencedColumns: ['id']
          },
        ]
      }
      tasks: {
        Row: {
          account_id: string | null
          album_id: number
          attempts: number
          created_at: string
          id: number
          last_error: string | null
          leased_until: string | null
          run_at: string
          status: string
          updated_at: string
          worker_id: string | null
        }
        Insert: {
          account_id?: string | null
          album_id: number
          attempts?: number
          created_at?: string
          id?: number
          last_error?: string | null
          leased_until?: string | null
          run_at: string
          status?: string
          updated_at?: string
          worker_id?: string | null
        }
        Update: {
          account_id?: string | null
          album_id?: number
          attempts?: number
          created_at?: string
          id?: number
          last_error?: string | null
          leased_until?: string | null
          run_at?: string
          status?: string
          updated_at?: string
          worker_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'scrape_jobs_account_id_fkey'
            columns: ['account_id']
            isOneToOne: false
            referencedRelation: 'fb_accounts'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'scrape_jobs_album_id_fkey'
            columns: ['album_id']
            isOneToOne: false
            referencedRelation: 'albums'
            referencedColumns: ['id']
          },
        ]
      }
      users: {
        Row: {
          face_vector: string | null
          id: string
          is_onboarded: boolean
        }
        Insert: {
          face_vector?: string | null
          id: string
          is_onboarded?: boolean
        }
        Update: {
          face_vector?: string | null
          id?: string
          is_onboarded?: boolean
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      batch_update_images: { Args: { updates: Json }; Returns: undefined }
      fetch_or_create_user: {
        Args: { p_id: string }
        Returns: {
          face_vector: string | null
          id: string
          is_onboarded: boolean
        }
        SetofOptions: {
          from: '*'
          to: 'users'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      find_similar_faces: {
        Args: { distance_threshold: number; target_face_id: number }
        Returns: Array<{
          distance: number
          face_id: number
          facial_area: Json
          image_id: number
          image_url: string
        }>
      }
      get_faces_from_image: {
        Args: { p_image_id: number }
        Returns: Array<{
          created_at: string
          face_height: string
          face_vector: string
          face_width: string
          face_x: string
          face_y: string
          id: number
        }>
      }
      get_faces_from_user_album: {
        Args: { p_album_id: number; p_threshold: number; p_user_id: string }
        Returns: Array<{
          distance: number
          face_created_at: string
          face_height: string
          face_id: number
          face_width: string
          face_x: string
          face_y: string
          image_id: number
          minio_key: string
        }>
      }
      get_faces_from_user_albums: {
        Args: {
          p_album_ids: Array<number>
          p_limit: number
          p_threshold?: number
          p_user_id: string
        }
        Returns: Array<{
          album_id: number
          distance: number
          face_created_at: string
          face_height: string
          face_id: number
          face_width: string
          face_x: string
          face_y: string
          image_id: number
          minio_key: string
        }>
      }
      get_faces_from_user_all_albums: {
        Args: { p_limit: number; p_threshold?: number; p_user_id: string }
        Returns: Array<{
          distance: number
          face_created_at: string
          face_height: string
          face_id: number
          face_width: string
          face_x: string
          face_y: string
          image_id: number
          image_url: string
        }>
      }
      get_first_image_per_album: {
        Args: { album_ids: Array<number> }
        Returns: Array<{
          album_id: number
          created_at: string
          id: number
          minio_key: string
        }>
      }
      upsert_face_centroid: {
        Args: { face_vector: string; user_id: string }
        Returns: undefined
      }
      upsert_face_centroid_multi: {
        Args: { p_face_ids: Array<number>; p_user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema['Enums']
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
