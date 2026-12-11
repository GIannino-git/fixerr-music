
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "account_status_history": {
                  Row: {
                    "changed_by": string | null,"created_at": string,"from_status": string | null,"id": string,"reason": string | null,"to_status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_by"?: string | null,"created_at"?: string,"from_status"?: string | null,"id"?: string,"reason"?: string | null,"to_status": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "changed_by"?: string | null,"created_at"?: string,"from_status"?: string | null,"id"?: string,"reason"?: string | null,"to_status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "account_status_history_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"albums": {
                  Row: {
                    "created_at": string,"id": string,"label": string | null,"liner_notes": string | null,"release_id": string,"total_discs": number,"upc": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"label"?: string | null,"liner_notes"?: string | null,"release_id": string,"total_discs"?: number,"upc"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"label"?: string | null,"liner_notes"?: string | null,"release_id"?: string,"total_discs"?: number,"upc"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "albums_release_id_fkey"
      columns: ["release_id"]
isOneToOne: true
      referencedRelation: "releases"
      referencedColumns: ["id"]
    }
                  ]
                },"analytics_events": {
                  Row: {
                    "created_at": string,"data": NonNullable<Json>,"id": number,"path": string,"type": string,"updated_at": string,"visitor_hash": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"id"?: never,"path": string,"type": string,"updated_at"?: string,"visitor_hash"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"id"?: never,"path"?: string,"type"?: string,"updated_at"?: string,"visitor_hash"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"app_errors": {
                  Row: {
                    "code": string | null,"created_at": string,"digest": string | null,"id": number,"level": string,"message": string,"path": string | null,"request_id": string | null,"scope": string,"user_id_hash": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code"?: string | null,"created_at"?: string,"digest"?: string | null,"id"?: never,"level"?: string,"message": string,"path"?: string | null,"request_id"?: string | null,"scope": string,"user_id_hash"?: string | null
                  }
                  Update: {
                    "code"?: string | null,"created_at"?: string,"digest"?: string | null,"id"?: never,"level"?: string,"message"?: string,"path"?: string | null,"request_id"?: string | null,"scope"?: string,"user_id_hash"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"artists": {
                  Row: {
                    "bio": string | null,"created_at": string,"id": string,"image_url": string | null,"is_placeholder": boolean,"is_primary": boolean,"name": string,"published": boolean,"slug": string,"updated_at": string,"verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "bio"?: string | null,"created_at"?: string,"id"?: string,"image_url"?: string | null,"is_placeholder"?: boolean,"is_primary"?: boolean,"name": string,"published"?: boolean,"slug": string,"updated_at"?: string,"verified"?: boolean
                  }
                  Update: {
                    "bio"?: string | null,"created_at"?: string,"id"?: string,"image_url"?: string | null,"is_placeholder"?: boolean,"is_primary"?: boolean,"name"?: string,"published"?: boolean,"slug"?: string,"updated_at"?: string,"verified"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"details": NonNullable<Json>,"entity": string,"entity_id": string | null,"id": number,"ip_hash": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity": string,"entity_id"?: string | null,"id"?: never,"ip_hash"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity"?: string,"entity_id"?: string | null,"id"?: never,"ip_hash"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"beat_licenses": {
                  Row: {
                    "active": boolean,"created_at": string,"deliverables": string | null,"id": string,"is_exclusive": boolean,"is_placeholder": boolean,"key": string,"name": string,"sort_order": number,"terms": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"deliverables"?: string | null,"id"?: string,"is_exclusive"?: boolean,"is_placeholder"?: boolean,"key": string,"name": string,"sort_order"?: number,"terms"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"deliverables"?: string | null,"id"?: string,"is_exclusive"?: boolean,"is_placeholder"?: boolean,"key"?: string,"name"?: string,"sort_order"?: number,"terms"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"beat_prices": {
                  Row: {
                    "beat_id": string,"created_at": string,"currency": string,"deleted_at": string | null,"id": string,"license_id": string,"price_usd_cents": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "beat_id": string,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"id"?: string,"license_id": string,"price_usd_cents": number,"updated_at"?: string
                  }
                  Update: {
                    "beat_id"?: string,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"id"?: string,"license_id"?: string,"price_usd_cents"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "beat_prices_beat_id_fkey"
      columns: ["beat_id"]
isOneToOne: false
      referencedRelation: "beats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "beat_prices_license_id_fkey"
      columns: ["license_id"]
isOneToOne: false
      referencedRelation: "beat_licenses"
      referencedColumns: ["id"]
    }
                  ]
                },"beat_purchases": {
                  Row: {
                    "beat_id": string,"created_at": string,"id": string,"is_exclusive": boolean,"license_id": string,"licensee_name": string,"order_id": string,"order_item_id": string,"status": string,"terms_snapshot": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "beat_id": string,"created_at"?: string,"id"?: string,"is_exclusive": boolean,"license_id": string,"licensee_name": string,"order_id": string,"order_item_id": string,"status"?: string,"terms_snapshot"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "beat_id"?: string,"created_at"?: string,"id"?: string,"is_exclusive"?: boolean,"license_id"?: string,"licensee_name"?: string,"order_id"?: string,"order_item_id"?: string,"status"?: string,"terms_snapshot"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "beat_purchases_beat_id_fkey"
      columns: ["beat_id"]
isOneToOne: false
      referencedRelation: "beats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "beat_purchases_license_id_fkey"
      columns: ["license_id"]
isOneToOne: false
      referencedRelation: "beat_licenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "beat_purchases_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "beat_purchases_order_item_id_fkey"
      columns: ["order_item_id"]
isOneToOne: true
      referencedRelation: "order_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "beat_purchases_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"beats": {
                  Row: {
                    "bpm": number,"cover_url": string | null,"created_at": string,"deleted_at": string | null,"file_path": string | null,"genre": string | null,"id": string,"is_placeholder": boolean,"mood": string | null,"musical_key": string | null,"preview_url": string | null,"producer": string | null,"slug": string,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bpm": number,"cover_url"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"file_path"?: string | null,"genre"?: string | null,"id"?: string,"is_placeholder"?: boolean,"mood"?: string | null,"musical_key"?: string | null,"preview_url"?: string | null,"producer"?: string | null,"slug": string,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "bpm"?: number,"cover_url"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"file_path"?: string | null,"genre"?: string | null,"id"?: string,"is_placeholder"?: boolean,"mood"?: string | null,"musical_key"?: string | null,"preview_url"?: string | null,"producer"?: string | null,"slug"?: string,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"booking_availability": {
                  Row: {
                    "booking_id": string | null,"created_at": string,"created_by": string | null,"date": string,"event_id": string | null,"id": string,"internal_note": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date": string,"event_id"?: string | null,"id"?: string,"internal_note"?: string | null,"status": string,"updated_at"?: string
                  }
                  Update: {
                    "booking_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date"?: string,"event_id"?: string | null,"id"?: string,"internal_note"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_availability_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_availability_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_availability_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"booking_notes": {
                  Row: {
                    "author_id": string | null,"booking_id": string,"created_at": string,"id": string,"note": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"booking_id": string,"created_at"?: string,"id"?: string,"note": string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string | null,"booking_id"?: string,"created_at"?: string,"id"?: string,"note"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_notes_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_notes_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    }
                  ]
                },"booking_status_history": {
                  Row: {
                    "booking_id": string,"changed_by": string | null,"created_at": string,"from_status": string | null,"id": string,"to_status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id": string,"changed_by"?: string | null,"created_at"?: string,"from_status"?: string | null,"id"?: string,"to_status": string,"updated_at"?: string
                  }
                  Update: {
                    "booking_id"?: string,"changed_by"?: string | null,"created_at"?: string,"from_status"?: string | null,"id"?: string,"to_status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_status_history_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_status_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"bookings": {
                  Row: {
                    "anonymised_at": string | null,"assigned_to": string | null,"budget": string | null,"created_at": string,"currency": string,"customer_name": string,"deposit_usd_cents": number | null,"details": string | null,"email": string,"estimated_audience": number | null,"event_date": string,"event_location": string,"event_type": string,"id": string,"organization": string | null,"quoted_amount_usd_cents": number | null,"requested_service": string,"service_id": string | null,"source_ip_hash": string | null,"status": string,"updated_at": string,"user_id": string | null,"venue": string | null,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "anonymised_at"?: string | null,"assigned_to"?: string | null,"budget"?: string | null,"created_at"?: string,"currency"?: string,"customer_name": string,"deposit_usd_cents"?: number | null,"details"?: string | null,"email": string,"estimated_audience"?: number | null,"event_date": string,"event_location": string,"event_type": string,"id"?: string,"organization"?: string | null,"quoted_amount_usd_cents"?: number | null,"requested_service": string,"service_id"?: string | null,"source_ip_hash"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string | null,"venue"?: string | null,"whatsapp"?: string | null
                  }
                  Update: {
                    "anonymised_at"?: string | null,"assigned_to"?: string | null,"budget"?: string | null,"created_at"?: string,"currency"?: string,"customer_name"?: string,"deposit_usd_cents"?: number | null,"details"?: string | null,"email"?: string,"estimated_audience"?: number | null,"event_date"?: string,"event_location"?: string,"event_type"?: string,"id"?: string,"organization"?: string | null,"quoted_amount_usd_cents"?: number | null,"requested_service"?: string,"service_id"?: string | null,"source_ip_hash"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string | null,"venue"?: string | null,"whatsapp"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"cart_items": {
                  Row: {
                    "beat_id": string | null,"cart_id": string,"created_at": string,"id": string,"kind": string,"license_id": string | null,"quantity": number,"updated_at": string,"variant_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "beat_id"?: string | null,"cart_id": string,"created_at"?: string,"id"?: string,"kind": string,"license_id"?: string | null,"quantity"?: number,"updated_at"?: string,"variant_id"?: string | null
                  }
                  Update: {
                    "beat_id"?: string | null,"cart_id"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"license_id"?: string | null,"quantity"?: number,"updated_at"?: string,"variant_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cart_items_beat_id_fkey"
      columns: ["beat_id"]
isOneToOne: false
      referencedRelation: "beats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_cart_id_fkey"
      columns: ["cart_id"]
isOneToOne: false
      referencedRelation: "carts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_license_id_fkey"
      columns: ["license_id"]
isOneToOne: false
      referencedRelation: "beat_licenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"carts": {
                  Row: {
                    "created_at": string,"currency": string,"expires_at": string,"id": string,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"currency"?: string,"expires_at"?: string,"id"?: string,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"currency"?: string,"expires_at"?: string,"id"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "carts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"collaborations": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"description": string | null,"id": string,"image_url": string | null,"is_placeholder": boolean,"kind": string,"name": string,"published": boolean,"sort_order": number,"updated_at": string,"url": string | null,"verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"image_url"?: string | null,"is_placeholder"?: boolean,"kind": string,"name": string,"published"?: boolean,"sort_order"?: number,"updated_at"?: string,"url"?: string | null,"verified"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"image_url"?: string | null,"is_placeholder"?: boolean,"kind"?: string,"name"?: string,"published"?: boolean,"sort_order"?: number,"updated_at"?: string,"url"?: string | null,"verified"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"contact_messages": {
                  Row: {
                    "anonymised_at": string | null,"assigned_to": string | null,"created_at": string,"email": string,"id": string,"kind": string,"message": string,"name": string,"source_ip_hash": string | null,"status": string,"subject": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "anonymised_at"?: string | null,"assigned_to"?: string | null,"created_at"?: string,"email": string,"id"?: string,"kind": string,"message": string,"name": string,"source_ip_hash"?: string | null,"status"?: string,"subject": string,"updated_at"?: string
                  }
                  Update: {
                    "anonymised_at"?: string | null,"assigned_to"?: string | null,"created_at"?: string,"email"?: string,"id"?: string,"kind"?: string,"message"?: string,"name"?: string,"source_ip_hash"?: string | null,"status"?: string,"subject"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contact_messages_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"content_access": {
                  Row: {
                    "content_id": string,"created_at": string,"expires_at": string | null,"granted_by": string | null,"id": string,"reason": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content_id": string,"created_at"?: string,"expires_at"?: string | null,"granted_by"?: string | null,"id"?: string,"reason"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "content_id"?: string,"created_at"?: string,"expires_at"?: string | null,"granted_by"?: string | null,"id"?: string,"reason"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_access_content_id_fkey"
      columns: ["content_id"]
isOneToOne: false
      referencedRelation: "exclusive_content"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "content_access_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "content_access_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"content_revisions": {
                  Row: {
                    "created_at": string,"created_by": string | null,"entity": string,"entity_id": string,"id": string,"note": string | null,"snapshot": NonNullable<Json>,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"entity": string,"entity_id": string,"id"?: string,"note"?: string | null,"snapshot": NonNullable<Json>,"version": number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"entity"?: string,"entity_id"?: string,"id"?: string,"note"?: string | null,"snapshot"?: NonNullable<Json>,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_revisions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"digital_downloads": {
                  Row: {
                    "bucket": string,"created_at": string,"download_count": number,"expires_at": string | null,"file_path": string | null,"id": string,"last_downloaded_at": string | null,"max_downloads": number,"order_item_id": string,"revoked_at": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket"?: string,"created_at"?: string,"download_count"?: number,"expires_at"?: string | null,"file_path"?: string | null,"id"?: string,"last_downloaded_at"?: string | null,"max_downloads"?: number,"order_item_id": string,"revoked_at"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "bucket"?: string,"created_at"?: string,"download_count"?: number,"expires_at"?: string | null,"file_path"?: string | null,"id"?: string,"last_downloaded_at"?: string | null,"max_downloads"?: number,"order_item_id"?: string,"revoked_at"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "digital_downloads_order_item_id_fkey"
      columns: ["order_item_id"]
isOneToOne: true
      referencedRelation: "order_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "digital_downloads_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"discount_codes": {
                  Row: {
                    "active": boolean,"code": string,"created_at": string,"currency": string,"deleted_at": string | null,"ends_at": string | null,"id": string,"max_redemptions": number | null,"min_subtotal_cents": number | null,"per_customer_limit": number | null,"redemptions": number,"starts_at": string | null,"type": string,"updated_at": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"ends_at"?: string | null,"id"?: string,"max_redemptions"?: number | null,"min_subtotal_cents"?: number | null,"per_customer_limit"?: number | null,"redemptions"?: number,"starts_at"?: string | null,"type": string,"updated_at"?: string,"value": number
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"ends_at"?: string | null,"id"?: string,"max_redemptions"?: number | null,"min_subtotal_cents"?: number | null,"per_customer_limit"?: number | null,"redemptions"?: number,"starts_at"?: string | null,"type"?: string,"updated_at"?: string,"value"?: number
                  }
                  Relationships: [
                    
                  ]
                },"email_deliveries": {
                  Row: {
                    "attempts": number,"created_at": string,"id": string,"idempotency_key": string | null,"last_error_code": string | null,"next_attempt_at": string | null,"provider": string,"provider_message_id": string | null,"related_entity": string | null,"related_id": string | null,"status": string,"subject": string,"template": string,"to_hash": string,"to_masked": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"id"?: string,"idempotency_key"?: string | null,"last_error_code"?: string | null,"next_attempt_at"?: string | null,"provider"?: string,"provider_message_id"?: string | null,"related_entity"?: string | null,"related_id"?: string | null,"status"?: string,"subject": string,"template": string,"to_hash": string,"to_masked": string,"updated_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"id"?: string,"idempotency_key"?: string | null,"last_error_code"?: string | null,"next_attempt_at"?: string | null,"provider"?: string,"provider_message_id"?: string | null,"related_entity"?: string | null,"related_id"?: string | null,"status"?: string,"subject"?: string,"template"?: string,"to_hash"?: string,"to_masked"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"event_media": {
                  Row: {
                    "caption": string | null,"created_at": string,"event_id": string,"id": string,"kind": string,"media_asset_id": string | null,"sort_order": number,"updated_at": string,"url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "caption"?: string | null,"created_at"?: string,"event_id": string,"id"?: string,"kind": string,"media_asset_id"?: string | null,"sort_order"?: number,"updated_at"?: string,"url"?: string | null
                  }
                  Update: {
                    "caption"?: string | null,"created_at"?: string,"event_id"?: string,"id"?: string,"kind"?: string,"media_asset_id"?: string | null,"sort_order"?: number,"updated_at"?: string,"url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_media_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_media_media_asset_id_fkey"
      columns: ["media_asset_id"]
isOneToOne: false
      referencedRelation: "media_assets"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "city": string | null,"country": string | null,"created_at": string,"deleted_at": string | null,"description": string | null,"ends_at": string | null,"gallery": (string)[],"id": string,"is_placeholder": boolean,"poster_url": string | null,"published": boolean,"slug": string,"starts_at": string,"status": string,"ticket_url": string | null,"timezone": string,"title": string,"updated_at": string,"venue": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string | null,"country"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"ends_at"?: string | null,"gallery"?: (string)[],"id"?: string,"is_placeholder"?: boolean,"poster_url"?: string | null,"published"?: boolean,"slug": string,"starts_at": string,"status"?: string,"ticket_url"?: string | null,"timezone"?: string,"title": string,"updated_at"?: string,"venue"?: string | null
                  }
                  Update: {
                    "city"?: string | null,"country"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"ends_at"?: string | null,"gallery"?: (string)[],"id"?: string,"is_placeholder"?: boolean,"poster_url"?: string | null,"published"?: boolean,"slug"?: string,"starts_at"?: string,"status"?: string,"ticket_url"?: string | null,"timezone"?: string,"title"?: string,"updated_at"?: string,"venue"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"exclusive_content": {
                  Row: {
                    "body": string | null,"created_at": string,"deleted_at": string | null,"id": string,"is_placeholder": boolean,"kind": string,"media_path": string | null,"published": boolean,"published_at": string,"required_tier": string,"summary": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_placeholder"?: boolean,"kind": string,"media_path"?: string | null,"published"?: boolean,"published_at"?: string,"required_tier": string,"summary"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_placeholder"?: boolean,"kind"?: string,"media_path"?: string | null,"published"?: boolean,"published_at"?: string,"required_tier"?: string,"summary"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"feature_flags": {
                  Row: {
                    "created_at": string,"description": string | null,"enabled": boolean,"key": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"enabled"?: boolean,"key": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"enabled"?: boolean,"key"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "feature_flags_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"giveaway_audit": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"details": NonNullable<Json>,"giveaway_id": string,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"giveaway_id": string,"id"?: string,"updated_at"?: string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"giveaway_id"?: string,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "giveaway_audit_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "giveaway_audit_giveaway_id_fkey"
      columns: ["giveaway_id"]
isOneToOne: false
      referencedRelation: "giveaways"
      referencedColumns: ["id"]
    }
                  ]
                },"giveaway_entries": {
                  Row: {
                    "anonymised_at": string | null,"country": string,"created_at": string,"disqualified": boolean,"disqualified_reason": string | null,"email": string,"email_normalized": string,"giveaway_id": string,"id": string,"is_winner": boolean,"name": string,"source_ip_hash": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "anonymised_at"?: string | null,"country": string,"created_at"?: string,"disqualified"?: boolean,"disqualified_reason"?: string | null,"email": string,"email_normalized": string,"giveaway_id": string,"id"?: string,"is_winner"?: boolean,"name": string,"source_ip_hash"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "anonymised_at"?: string | null,"country"?: string,"created_at"?: string,"disqualified"?: boolean,"disqualified_reason"?: string | null,"email"?: string,"email_normalized"?: string,"giveaway_id"?: string,"id"?: string,"is_winner"?: boolean,"name"?: string,"source_ip_hash"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "giveaway_entries_giveaway_id_fkey"
      columns: ["giveaway_id"]
isOneToOne: false
      referencedRelation: "giveaways"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "giveaway_entries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"giveaway_winners": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"drawn_at": string,"drawn_by": string | null,"entry_id": string,"giveaway_id": string,"id": string,"notified_at": string | null,"public_display_name": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"drawn_at"?: string,"drawn_by"?: string | null,"entry_id": string,"giveaway_id": string,"id"?: string,"notified_at"?: string | null,"public_display_name"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"drawn_at"?: string,"drawn_by"?: string | null,"entry_id"?: string,"giveaway_id"?: string,"id"?: string,"notified_at"?: string | null,"public_display_name"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "giveaway_winners_drawn_by_fkey"
      columns: ["drawn_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "giveaway_winners_entry_id_fkey"
      columns: ["entry_id"]
isOneToOne: true
      referencedRelation: "giveaway_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "giveaway_winners_giveaway_id_fkey"
      columns: ["giveaway_id"]
isOneToOne: false
      referencedRelation: "giveaways"
      referencedColumns: ["id"]
    }
                  ]
                },"giveaways": {
                  Row: {
                    "created_at": string,"description": string | null,"eligibility": string,"ends_at": string,"id": string,"image_url": string | null,"is_placeholder": boolean,"members_only": boolean,"prize": string,"requirements": (string)[],"rules_approved_at": string | null,"rules_approved_by": string | null,"slug": string,"starts_at": string,"status": string,"title": string,"updated_at": string,"winner_display_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"eligibility": string,"ends_at": string,"id"?: string,"image_url"?: string | null,"is_placeholder"?: boolean,"members_only"?: boolean,"prize": string,"requirements"?: (string)[],"rules_approved_at"?: string | null,"rules_approved_by"?: string | null,"slug": string,"starts_at": string,"status"?: string,"title": string,"updated_at"?: string,"winner_display_name"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"eligibility"?: string,"ends_at"?: string,"id"?: string,"image_url"?: string | null,"is_placeholder"?: boolean,"members_only"?: boolean,"prize"?: string,"requirements"?: (string)[],"rules_approved_at"?: string | null,"rules_approved_by"?: string | null,"slug"?: string,"starts_at"?: string,"status"?: string,"title"?: string,"updated_at"?: string,"winner_display_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "giveaways_rules_approved_by_fkey"
      columns: ["rules_approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"inventory": {
                  Row: {
                    "created_at": string,"id": string,"low_stock_threshold": number,"quantity": number,"updated_at": string,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"low_stock_threshold"?: number,"quantity"?: number,"updated_at"?: string,"variant_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"low_stock_threshold"?: number,"quantity"?: number,"updated_at"?: string,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: true
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"inventory_movements": {
                  Row: {
                    "created_at": string,"created_by": string | null,"delta": number,"id": string,"note": string | null,"order_id": string | null,"quantity_after": number,"reason": string,"updated_at": string,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"delta": number,"id"?: string,"note"?: string | null,"order_id"?: string | null,"quantity_after": number,"reason": string,"updated_at"?: string,"variant_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"delta"?: number,"id"?: string,"note"?: string | null,"order_id"?: string | null,"quantity_after"?: number,"reason"?: string,"updated_at"?: string,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_movements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_movements_order_fk"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_movements_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"media_assets": {
                  Row: {
                    "alt_text": string | null,"bucket": string,"caption": string | null,"checksum_sha256": string | null,"created_at": string,"credit": string | null,"deleted_at": string | null,"depicts_people": boolean,"duration_sec": number | null,"height": number | null,"id": string,"mime_type": string,"model_release_on_file": boolean,"path": string,"photographer_release_on_file": boolean,"replaced_at": string | null,"rights_status": string,"search": unknown,"size_bytes": number,"tags": (string)[],"thumbnail_path": string | null,"title": string | null,"updated_at": string,"uploaded_by": string | null,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alt_text"?: string | null,"bucket": string,"caption"?: string | null,"checksum_sha256"?: string | null,"created_at"?: string,"credit"?: string | null,"deleted_at"?: string | null,"depicts_people"?: boolean,"duration_sec"?: number | null,"height"?: number | null,"id"?: string,"mime_type": string,"model_release_on_file"?: boolean,"path": string,"photographer_release_on_file"?: boolean,"replaced_at"?: string | null,"rights_status"?: string,"search"?: never,"size_bytes": number,"tags"?: (string)[],"thumbnail_path"?: string | null,"title"?: string | null,"updated_at"?: string,"uploaded_by"?: string | null,"width"?: number | null
                  }
                  Update: {
                    "alt_text"?: string | null,"bucket"?: string,"caption"?: string | null,"checksum_sha256"?: string | null,"created_at"?: string,"credit"?: string | null,"deleted_at"?: string | null,"depicts_people"?: boolean,"duration_sec"?: number | null,"height"?: number | null,"id"?: string,"mime_type"?: string,"model_release_on_file"?: boolean,"path"?: string,"photographer_release_on_file"?: boolean,"replaced_at"?: string | null,"rights_status"?: string,"search"?: never,"size_bytes"?: number,"tags"?: (string)[],"thumbnail_path"?: string | null,"title"?: string | null,"updated_at"?: string,"uploaded_by"?: string | null,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "media_assets_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"membership_benefits": {
                  Row: {
                    "active": boolean,"created_at": string,"deleted_at": string | null,"description": string | null,"id": string,"label": string,"plan_id": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"label": string,"plan_id": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"label"?: string,"plan_id"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "membership_benefits_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "membership_plans"
      referencedColumns: ["id"]
    }
                  ]
                },"membership_plans": {
                  Row: {
                    "active": boolean,"approved": boolean,"created_at": string,"currency": string,"description": string | null,"id": string,"interval": string | null,"is_placeholder": boolean,"key": string,"name": string,"price_cents": number,"sort_order": number,"tier": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"approved"?: boolean,"created_at"?: string,"currency"?: string,"description"?: string | null,"id"?: string,"interval"?: string | null,"is_placeholder"?: boolean,"key": string,"name": string,"price_cents"?: number,"sort_order"?: number,"tier": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"approved"?: boolean,"created_at"?: string,"currency"?: string,"description"?: string | null,"id"?: string,"interval"?: string | null,"is_placeholder"?: boolean,"key"?: string,"name"?: string,"price_cents"?: number,"sort_order"?: number,"tier"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"navigation_items": {
                  Row: {
                    "created_at": string,"href": string,"id": string,"label": string,"locale": string | null,"menu": string,"parent_id": string | null,"sort_order": number,"updated_at": string,"visible": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"href": string,"id"?: string,"label": string,"locale"?: string | null,"menu": string,"parent_id"?: string | null,"sort_order"?: number,"updated_at"?: string,"visible"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"href"?: string,"id"?: string,"label"?: string,"locale"?: string | null,"menu"?: string,"parent_id"?: string | null,"sort_order"?: number,"updated_at"?: string,"visible"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "navigation_items_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "navigation_items"
      referencedColumns: ["id"]
    }
                  ]
                },"newsletter_subscribers": {
                  Row: {
                    "confirm_token": string | null,"confirm_token_hash": string | null,"confirmed_at": string | null,"created_at": string,"email": string,"id": string,"locale": string,"status": string,"unsubscribe_token_hash": string | null,"unsubscribed_at": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "confirm_token"?: string | null,"confirm_token_hash"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"email": string,"id"?: string,"locale"?: string,"status"?: string,"unsubscribe_token_hash"?: string | null,"unsubscribed_at"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "confirm_token"?: string | null,"confirm_token_hash"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"email"?: string,"id"?: string,"locale"?: string,"status"?: string,"unsubscribe_token_hash"?: string | null,"unsubscribed_at"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "newsletter_subscribers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"id": string,"kind": string,"link": string | null,"read_at": string | null,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"kind": string,"link"?: string | null,"read_at"?: string | null,"title": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"link"?: string | null,"read_at"?: string | null,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "beat_id": string | null,"created_at": string,"digital": boolean,"file_path": string | null,"id": string,"kind": string,"license_id": string | null,"line_usd_cents": number,"name": string,"order_id": string,"product_id": string | null,"quantity": number,"unit_usd_cents": number,"updated_at": string,"variant_id": string | null,"variant_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "beat_id"?: string | null,"created_at"?: string,"digital"?: boolean,"file_path"?: string | null,"id"?: string,"kind": string,"license_id"?: string | null,"line_usd_cents": number,"name": string,"order_id": string,"product_id"?: string | null,"quantity": number,"unit_usd_cents": number,"updated_at"?: string,"variant_id"?: string | null,"variant_name"?: string | null
                  }
                  Update: {
                    "beat_id"?: string | null,"created_at"?: string,"digital"?: boolean,"file_path"?: string | null,"id"?: string,"kind"?: string,"license_id"?: string | null,"line_usd_cents"?: number,"name"?: string,"order_id"?: string,"product_id"?: string | null,"quantity"?: number,"unit_usd_cents"?: number,"updated_at"?: string,"variant_id"?: string | null,"variant_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_beat_id_fkey"
      columns: ["beat_id"]
isOneToOne: false
      referencedRelation: "beats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_license_id_fkey"
      columns: ["license_id"]
isOneToOne: false
      referencedRelation: "beat_licenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"order_status_transitions": {
                  Row: {
                    "created_at": string,"from_status": string,"to_status": string,"updated_at": string,"via": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"from_status": string,"to_status": string,"updated_at"?: string,"via": string
                  }
                  Update: {
                    "created_at"?: string,"from_status"?: string,"to_status"?: string,"updated_at"?: string,"via"?: string
                  }
                  Relationships: [
                    
                  ]
                },"orders": {
                  Row: {
                    "anonymised_at": string | null,"cancelled_at": string | null,"client_request_id": string | null,"created_at": string,"currency": string,"customer_name": string,"discount_code": string | null,"discount_code_id": string | null,"discount_usd_cents": number,"email": string,"exchange_rate": number,"fulfillment": string,"id": string,"number": string,"paid_at": string | null,"payment_provider": string,"phone": string | null,"refunded_at": string | null,"shipping_address": string | null,"shipping_usd_cents": number,"status": string,"subtotal_usd_cents": number,"total_cents": number,"total_usd_cents": number,"tracking": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "anonymised_at"?: string | null,"cancelled_at"?: string | null,"client_request_id"?: string | null,"created_at"?: string,"currency": string,"customer_name": string,"discount_code"?: string | null,"discount_code_id"?: string | null,"discount_usd_cents"?: number,"email": string,"exchange_rate"?: number,"fulfillment": string,"id"?: string,"number": string,"paid_at"?: string | null,"payment_provider"?: string,"phone"?: string | null,"refunded_at"?: string | null,"shipping_address"?: string | null,"shipping_usd_cents"?: number,"status"?: string,"subtotal_usd_cents": number,"total_cents": number,"total_usd_cents": number,"tracking"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "anonymised_at"?: string | null,"cancelled_at"?: string | null,"client_request_id"?: string | null,"created_at"?: string,"currency"?: string,"customer_name"?: string,"discount_code"?: string | null,"discount_code_id"?: string | null,"discount_usd_cents"?: number,"email"?: string,"exchange_rate"?: number,"fulfillment"?: string,"id"?: string,"number"?: string,"paid_at"?: string | null,"payment_provider"?: string,"phone"?: string | null,"refunded_at"?: string | null,"shipping_address"?: string | null,"shipping_usd_cents"?: number,"status"?: string,"subtotal_usd_cents"?: number,"total_cents"?: number,"total_usd_cents"?: number,"tracking"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_discount_code_id_fkey"
      columns: ["discount_code_id"]
isOneToOne: false
      referencedRelation: "discount_codes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"page_sections": {
                  Row: {
                    "content": NonNullable<Json>,"created_at": string,"deleted_at": string | null,"id": string,"kind": string,"page_id": string,"sort_order": number,"updated_at": string,"visible": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "content"?: NonNullable<Json>,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind": string,"page_id": string,"sort_order"?: number,"updated_at"?: string,"visible"?: boolean
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind"?: string,"page_id"?: string,"sort_order"?: number,"updated_at"?: string,"visible"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "page_sections_page_id_fkey"
      columns: ["page_id"]
isOneToOne: false
      referencedRelation: "pages"
      referencedColumns: ["id"]
    }
                  ]
                },"pages": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"is_placeholder": boolean,"locale": string,"publish_at": string | null,"published": boolean,"published_at": string | null,"published_by": string | null,"published_snapshot": Json | null,"seo": NonNullable<Json>,"slug": string,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_placeholder"?: boolean,"locale"?: string,"publish_at"?: string | null,"published"?: boolean,"published_at"?: string | null,"published_by"?: string | null,"published_snapshot"?: Json | null,"seo"?: NonNullable<Json>,"slug": string,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_placeholder"?: boolean,"locale"?: string,"publish_at"?: string | null,"published"?: boolean,"published_at"?: string | null,"published_by"?: string | null,"published_snapshot"?: Json | null,"seo"?: NonNullable<Json>,"slug"?: string,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pages_published_by_fkey"
      columns: ["published_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount_cents": number,"created_at": string,"currency": string,"id": string,"order_id": string | null,"order_number": string | null,"provider": string,"provider_event_id": string,"raw": NonNullable<Json>,"recorded_by": string | null,"result": string,"subscription_id": string | null,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"currency": string,"id"?: string,"order_id"?: string | null,"order_number"?: string | null,"provider": string,"provider_event_id": string,"raw"?: NonNullable<Json>,"recorded_by"?: string | null,"result"?: string,"subscription_id"?: string | null,"type": string,"updated_at"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"currency"?: string,"id"?: string,"order_id"?: string | null,"order_number"?: string | null,"provider"?: string,"provider_event_id"?: string,"raw"?: NonNullable<Json>,"recorded_by"?: string | null,"result"?: string,"subscription_id"?: string | null,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["id"]
    }
                  ]
                },"permissions": {
                  Row: {
                    "created_at": string,"description": string,"is_staff": boolean,"key": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description": string,"is_staff"?: boolean,"key": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"is_staff"?: boolean,"key"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"playlist_tracks": {
                  Row: {
                    "created_at": string,"playlist_id": string,"position": number,"track_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"playlist_id": string,"position": number,"track_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"playlist_id"?: string,"position"?: number,"track_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "playlist_tracks_playlist_id_fkey"
      columns: ["playlist_id"]
isOneToOne: false
      referencedRelation: "playlists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "playlist_tracks_track_id_fkey"
      columns: ["track_id"]
isOneToOne: false
      referencedRelation: "tracks"
      referencedColumns: ["id"]
    }
                  ]
                },"playlists": {
                  Row: {
                    "cover_url": string | null,"created_at": string,"description": string | null,"id": string,"is_placeholder": boolean,"published": boolean,"slug": string,"title": string,"updated_at": string,"visibility": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cover_url"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_placeholder"?: boolean,"published"?: boolean,"slug": string,"title": string,"updated_at"?: string,"visibility"?: string
                  }
                  Update: {
                    "cover_url"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_placeholder"?: boolean,"published"?: boolean,"slug"?: string,"title"?: string,"updated_at"?: string,"visibility"?: string
                  }
                  Relationships: [
                    
                  ]
                },"product_categories": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"name": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"product_variants": {
                  Row: {
                    "active": boolean,"created_at": string,"currency": string,"deleted_at": string | null,"id": string,"name": string,"price_usd_cents": number | null,"product_id": string,"sku": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"id"?: string,"name": string,"price_usd_cents"?: number | null,"product_id": string,"sku": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"id"?: string,"name"?: string,"price_usd_cents"?: number | null,"product_id"?: string,"sku"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_variants_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "active": boolean,"category": string,"created_at": string,"currency": string,"deleted_at": string | null,"description": string | null,"digital": boolean,"file_path": string | null,"id": string,"images": (string)[],"is_placeholder": boolean,"limited_edition": boolean,"name": string,"price_usd_cents": number,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category": string,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"description"?: string | null,"digital"?: boolean,"file_path"?: string | null,"id"?: string,"images"?: (string)[],"is_placeholder"?: boolean,"limited_edition"?: boolean,"name": string,"price_usd_cents": number,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"category"?: string,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"description"?: string | null,"digital"?: boolean,"file_path"?: string | null,"id"?: string,"images"?: (string)[],"is_placeholder"?: boolean,"limited_edition"?: boolean,"name"?: string,"price_usd_cents"?: number,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_category_fkey"
      columns: ["category"]
isOneToOne: false
      referencedRelation: "product_categories"
      referencedColumns: ["slug"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"deleted_at": string | null,"display_name": string | null,"email": string | null,"id": string,"locale": string,"status": string,"status_reason": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"display_name"?: string | null,"email"?: string | null,"id": string,"locale"?: string,"status"?: string,"status_reason"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"display_name"?: string | null,"email"?: string | null,"id"?: string,"locale"?: string,"status"?: string,"status_reason"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"quotations": {
                  Row: {
                    "accepted_at": string | null,"booking_id": string | null,"created_at": string,"created_by": string | null,"currency": string,"customer_name": string,"deposit_cents": number,"discount_cents": number,"email": string,"id": string,"line_items": NonNullable<Json>,"number": string,"sent_at": string | null,"service_id": string | null,"status": string,"subtotal_cents": number,"tax_cents": number,"terms": string | null,"total_cents": number,"updated_at": string,"user_id": string | null,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"booking_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"customer_name": string,"deposit_cents"?: number,"discount_cents"?: number,"email": string,"id"?: string,"line_items"?: NonNullable<Json>,"number": string,"sent_at"?: string | null,"service_id"?: string | null,"status"?: string,"subtotal_cents"?: number,"tax_cents"?: number,"terms"?: string | null,"total_cents"?: number,"updated_at"?: string,"user_id"?: string | null,"valid_until"?: string | null
                  }
                  Update: {
                    "accepted_at"?: string | null,"booking_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"customer_name"?: string,"deposit_cents"?: number,"discount_cents"?: number,"email"?: string,"id"?: string,"line_items"?: NonNullable<Json>,"number"?: string,"sent_at"?: string | null,"service_id"?: string | null,"status"?: string,"subtotal_cents"?: number,"tax_cents"?: number,"terms"?: string | null,"total_cents"?: number,"updated_at"?: string,"user_id"?: string | null,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotations_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotations_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "created_at": string,"hits": number,"key": string,"updated_at": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"hits"?: number,"key": string,"updated_at"?: string,"window_start"?: string
                  }
                  Update: {
                    "created_at"?: string,"hits"?: number,"key"?: string,"updated_at"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"refunds": {
                  Row: {
                    "amount_cents": number,"approved_by": string | null,"created_at": string,"currency": string,"id": string,"order_id": string,"payment_id": string | null,"processed_at": string | null,"reason": string,"requested_by": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"approved_by"?: string | null,"created_at"?: string,"currency": string,"id"?: string,"order_id": string,"payment_id"?: string | null,"processed_at"?: string | null,"reason": string,"requested_by"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"approved_by"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"order_id"?: string,"payment_id"?: string | null,"processed_at"?: string | null,"reason"?: string,"requested_by"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "refunds_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"releases": {
                  Row: {
                    "artist": string,"artist_id": string | null,"cover_url": string | null,"created_at": string,"deleted_at": string | null,"description": string | null,"featuring": (string)[],"genre": string | null,"id": string,"is_placeholder": boolean,"producers": (string)[],"published": boolean,"release_date": string,"slug": string,"streaming_links": NonNullable<Json>,"title": string,"type": string,"updated_at": string,"visibility": string,"youtube_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "artist": string,"artist_id"?: string | null,"cover_url"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"featuring"?: (string)[],"genre"?: string | null,"id"?: string,"is_placeholder"?: boolean,"producers"?: (string)[],"published"?: boolean,"release_date": string,"slug": string,"streaming_links"?: NonNullable<Json>,"title": string,"type": string,"updated_at"?: string,"visibility"?: string,"youtube_id"?: string | null
                  }
                  Update: {
                    "artist"?: string,"artist_id"?: string | null,"cover_url"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"featuring"?: (string)[],"genre"?: string | null,"id"?: string,"is_placeholder"?: boolean,"producers"?: (string)[],"published"?: boolean,"release_date"?: string,"slug"?: string,"streaming_links"?: NonNullable<Json>,"title"?: string,"type"?: string,"updated_at"?: string,"visibility"?: string,"youtube_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "releases_artist_id_fkey"
      columns: ["artist_id"]
isOneToOne: false
      referencedRelation: "artists"
      referencedColumns: ["id"]
    }
                  ]
                },"role_permissions": {
                  Row: {
                    "created_at": string,"permission_key": string,"role_key": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"permission_key": string,"role_key": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"permission_key"?: string,"role_key"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "role_permissions_permission_key_fkey"
      columns: ["permission_key"]
isOneToOne: false
      referencedRelation: "permissions"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "role_permissions_role_key_fkey"
      columns: ["role_key"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["key"]
    }
                  ]
                },"roles": {
                  Row: {
                    "assignable": boolean,"created_at": string,"description": string | null,"is_staff": boolean,"key": string,"name": string,"rank": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignable"?: boolean,"created_at"?: string,"description"?: string | null,"is_staff"?: boolean,"key": string,"name": string,"rank": number,"updated_at"?: string
                  }
                  Update: {
                    "assignable"?: boolean,"created_at"?: string,"description"?: string | null,"is_staff"?: boolean,"key"?: string,"name"?: string,"rank"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"services": {
                  Row: {
                    "active": boolean,"bookable": boolean,"created_at": string,"currency": string,"deleted_at": string | null,"description": string | null,"duration_label": string | null,"example_track_ids": (string)[],"id": string,"is_placeholder": boolean,"name": string,"portfolio": (string)[],"price_from": boolean,"price_usd_cents": number | null,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"bookable"?: boolean,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"description"?: string | null,"duration_label"?: string | null,"example_track_ids"?: (string)[],"id"?: string,"is_placeholder"?: boolean,"name": string,"portfolio"?: (string)[],"price_from"?: boolean,"price_usd_cents"?: number | null,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"bookable"?: boolean,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"description"?: string | null,"duration_label"?: string | null,"example_track_ids"?: (string)[],"id"?: string,"is_placeholder"?: boolean,"name"?: string,"portfolio"?: (string)[],"price_from"?: boolean,"price_usd_cents"?: number | null,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"shipments": {
                  Row: {
                    "carrier": string | null,"created_at": string,"delivered_at": string | null,"id": string,"order_id": string,"shipped_at": string | null,"status": string,"tracking_number": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "carrier"?: string | null,"created_at"?: string,"delivered_at"?: string | null,"id"?: string,"order_id": string,"shipped_at"?: string | null,"status"?: string,"tracking_number"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "carrier"?: string | null,"created_at"?: string,"delivered_at"?: string | null,"id"?: string,"order_id"?: string,"shipped_at"?: string | null,"status"?: string,"tracking_number"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shipments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"sponsors": {
                  Row: {
                    "contract_end": string | null,"contract_start": string | null,"created_at": string,"deleted_at": string | null,"id": string,"logo_url": string | null,"name": string,"notes": string | null,"updated_at": string,"url": string | null,"verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "contract_end"?: string | null,"contract_start"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"logo_url"?: string | null,"name": string,"notes"?: string | null,"updated_at"?: string,"url"?: string | null,"verified"?: boolean
                  }
                  Update: {
                    "contract_end"?: string | null,"contract_start"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"logo_url"?: string | null,"name"?: string,"notes"?: string | null,"updated_at"?: string,"url"?: string | null,"verified"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"staff_invitations": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"revoked_at": string | null,"role_key": string,"token_hash": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email": string,"expires_at": string,"id"?: string,"invited_by"?: string | null,"revoked_at"?: string | null,"role_key": string,"token_hash": string,"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"revoked_at"?: string | null,"role_key"?: string,"token_hash"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_invitations_accepted_by_fkey"
      columns: ["accepted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_invitations_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_invitations_role_key_fkey"
      columns: ["role_key"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["key"]
    }
                  ]
                },"streaming_links": {
                  Row: {
                    "artist_id": string | null,"created_at": string,"id": string,"platform": string,"release_id": string | null,"sort_order": number,"track_id": string | null,"updated_at": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "artist_id"?: string | null,"created_at"?: string,"id"?: string,"platform": string,"release_id"?: string | null,"sort_order"?: number,"track_id"?: string | null,"updated_at"?: string,"url": string
                  }
                  Update: {
                    "artist_id"?: string | null,"created_at"?: string,"id"?: string,"platform"?: string,"release_id"?: string | null,"sort_order"?: number,"track_id"?: string | null,"updated_at"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "streaming_links_artist_id_fkey"
      columns: ["artist_id"]
isOneToOne: false
      referencedRelation: "artists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "streaming_links_release_id_fkey"
      columns: ["release_id"]
isOneToOne: false
      referencedRelation: "releases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "streaming_links_track_id_fkey"
      columns: ["track_id"]
isOneToOne: false
      referencedRelation: "tracks"
      referencedColumns: ["id"]
    }
                  ]
                },"subscription_requests": {
                  Row: {
                    "created_at": string,"decided_at": string | null,"decided_by": string | null,"id": string,"plan_id": string,"staff_note": string | null,"status": string,"subscription_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"plan_id": string,"staff_note"?: string | null,"status"?: string,"subscription_id"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"plan_id"?: string,"staff_note"?: string | null,"status"?: string,"subscription_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscription_requests_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscription_requests_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "membership_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscription_requests_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscription_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean,"cancelled_at": string | null,"created_at": string,"currency": string,"current_period_end": string | null,"current_period_start": string | null,"id": string,"plan_id": string,"price_cents": number,"provider": string,"provider_subscription_id": string | null,"status": string,"tier": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean,"cancelled_at"?: string | null,"created_at"?: string,"currency"?: string,"current_period_end"?: string | null,"current_period_start"?: string | null,"id"?: string,"plan_id": string,"price_cents"?: number,"provider"?: string,"provider_subscription_id"?: string | null,"status"?: string,"tier": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean,"cancelled_at"?: string | null,"created_at"?: string,"currency"?: string,"current_period_end"?: string | null,"current_period_start"?: string | null,"id"?: string,"plan_id"?: string,"price_cents"?: number,"provider"?: string,"provider_subscription_id"?: string | null,"status"?: string,"tier"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "membership_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"track_credits": {
                  Row: {
                    "artist_id": string | null,"created_at": string,"credit_name": string,"id": string,"role": string,"sort_order": number,"track_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "artist_id"?: string | null,"created_at"?: string,"credit_name": string,"id"?: string,"role": string,"sort_order"?: number,"track_id": string,"updated_at"?: string
                  }
                  Update: {
                    "artist_id"?: string | null,"created_at"?: string,"credit_name"?: string,"id"?: string,"role"?: string,"sort_order"?: number,"track_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "track_credits_artist_id_fkey"
      columns: ["artist_id"]
isOneToOne: false
      referencedRelation: "artists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "track_credits_track_id_fkey"
      columns: ["track_id"]
isOneToOne: false
      referencedRelation: "tracks"
      referencedColumns: ["id"]
    }
                  ]
                },"tracks": {
                  Row: {
                    "artist": string | null,"cover_url": string | null,"created_at": string,"deleted_at": string | null,"disc_number": number,"duration_sec": number | null,"explicit": boolean,"file_path": string | null,"id": string,"is_placeholder": boolean,"isrc": string | null,"preview_url": string | null,"release_id": string,"title": string,"track_number": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "artist"?: string | null,"cover_url"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"disc_number"?: number,"duration_sec"?: number | null,"explicit"?: boolean,"file_path"?: string | null,"id"?: string,"is_placeholder"?: boolean,"isrc"?: string | null,"preview_url"?: string | null,"release_id": string,"title": string,"track_number"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "artist"?: string | null,"cover_url"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"disc_number"?: number,"duration_sec"?: number | null,"explicit"?: boolean,"file_path"?: string | null,"id"?: string,"is_placeholder"?: boolean,"isrc"?: string | null,"preview_url"?: string | null,"release_id"?: string,"title"?: string,"track_number"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tracks_release_id_fkey"
      columns: ["release_id"]
isOneToOne: false
      referencedRelation: "releases"
      referencedColumns: ["id"]
    }
                  ]
                },"translations": {
                  Row: {
                    "created_at": string,"id": string,"key": string,"locale": string,"reviewed": boolean,"reviewed_at": string | null,"reviewed_by": string | null,"updated_at": string,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"key": string,"locale": string,"reviewed"?: boolean,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"updated_at"?: string,"value": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"key"?: string,"locale"?: string,"reviewed"?: boolean,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"updated_at"?: string,"value"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "translations_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_addresses": {
                  Row: {
                    "city": string,"country_code": string,"created_at": string,"id": string,"is_default": boolean,"label": string | null,"line1": string,"line2": string | null,"phone": string | null,"postal_code": string | null,"recipient_name": string,"region": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city": string,"country_code": string,"created_at"?: string,"id"?: string,"is_default"?: boolean,"label"?: string | null,"line1": string,"line2"?: string | null,"phone"?: string | null,"postal_code"?: string | null,"recipient_name": string,"region"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "city"?: string,"country_code"?: string,"created_at"?: string,"id"?: string,"is_default"?: boolean,"label"?: string | null,"line1"?: string,"line2"?: string | null,"phone"?: string | null,"postal_code"?: string | null,"recipient_name"?: string,"region"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_addresses_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_consents": {
                  Row: {
                    "consent_type": string,"created_at": string,"document_version": string,"granted": boolean,"id": string,"ip_hash": string | null,"source": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_type": string,"created_at"?: string,"document_version": string,"granted": boolean,"id"?: string,"ip_hash"?: string | null,"source"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "consent_type"?: string,"created_at"?: string,"document_version"?: string,"granted"?: boolean,"id"?: string,"ip_hash"?: string | null,"source"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_consents_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_preferences": {
                  Row: {
                    "created_at": string,"email_booking_updates": boolean,"email_marketing": boolean,"email_membership_updates": boolean,"email_order_updates": boolean,"preferred_currency": string,"theme": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email_booking_updates"?: boolean,"email_marketing"?: boolean,"email_membership_updates"?: boolean,"email_order_updates"?: boolean,"preferred_currency"?: string,"theme"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"email_booking_updates"?: boolean,"email_marketing"?: boolean,"email_membership_updates"?: boolean,"email_order_updates"?: boolean,"preferred_currency"?: string,"theme"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"granted_at": string,"granted_by": string | null,"role_key": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted_at"?: string,"granted_by"?: string | null,"role_key": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"granted_at"?: string,"granted_by"?: string | null,"role_key"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_roles_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_role_key_fkey"
      columns: ["role_key"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "user_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"videos": {
                  Row: {
                    "category": string,"created_at": string,"deleted_at": string | null,"description": string | null,"id": string,"is_placeholder": boolean,"published": boolean,"published_at": string,"release_id": string | null,"slug": string,"thumbnail_url": string | null,"title": string,"updated_at": string,"video_url": string | null,"visibility": string,"youtube_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"is_placeholder"?: boolean,"published"?: boolean,"published_at"?: string,"release_id"?: string | null,"slug": string,"thumbnail_url"?: string | null,"title": string,"updated_at"?: string,"video_url"?: string | null,"visibility"?: string,"youtube_id"?: string | null
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"is_placeholder"?: boolean,"published"?: boolean,"published_at"?: string,"release_id"?: string | null,"slug"?: string,"thumbnail_url"?: string | null,"title"?: string,"updated_at"?: string,"video_url"?: string | null,"visibility"?: string,"youtube_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "videos_release_id_fkey"
      columns: ["release_id"]
isOneToOne: false
      referencedRelation: "releases"
      referencedColumns: ["id"]
    }
                  ]
                },"website_settings": {
                  Row: {
                    "created_at": string,"is_public": boolean | null,"key": string,"updated_at": string,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"is_public"?: never,"key": string,"updated_at"?: string,"updated_by"?: string | null,"value": NonNullable<Json>
                  }
                  Update: {
                    "created_at"?: string,"is_public"?: never,"key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "website_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "downloads": {
                  Row: {
                    "available": boolean | null,"created_at": string,"download_count": number,"expires_at": string | null,"id": string,"last_downloaded_at": string | null,"max_downloads": number,"name": string,"order_id": string,"order_item_id": string,"revoked_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "digital_downloads_order_item_id_fkey"
      columns: ["order_item_id"]
isOneToOne: true
      referencedRelation: "order_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "digital_downloads_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"exclusive_content_index": {
                  Row: {
                    "id": string | null,"kind": string | null,"published_at": string | null,"required_tier": string | null,"summary": string | null,"title": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"memberships": {
                  Row: {
                    "active": boolean,"approved": boolean,"benefits": (string)[] | null,"currency": string,"description": string | null,"id": string,"interval": string | null,"is_placeholder": boolean,"name": string,"price_usd_cents": number,"sort_order": number,"tier": string
                  }
                  ComputedFields: never
                  Insert: {
                           "active"?: boolean | null,"approved"?: boolean | null,"benefits"?: never,"currency"?: string | null,"description"?: string | null,"id"?: string | null,"interval"?: string | null,"is_placeholder"?: boolean | null,"name"?: string | null,"price_usd_cents"?: number | null,"sort_order"?: number | null,"tier"?: string | null
                         }
                        Update: {
                           "active"?: boolean | null,"approved"?: boolean | null,"benefits"?: never,"currency"?: string | null,"description"?: string | null,"id"?: string | null,"interval"?: string | null,"is_placeholder"?: boolean | null,"name"?: string | null,"price_usd_cents"?: number | null,"sort_order"?: number | null,"tier"?: string | null
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "accept_staff_invitation":
{ Args: { "p_token_hash": string }; Returns: string
                           },
"activate_subscription_manual":
{ Args: { "p_period_months": number,"p_plan": string,"p_reference": string,"p_user": string }; Returns: Json
                           },
"admin_dashboard_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"anonymise_user":
{ Args: { "p_reason"?: string,"p_user_id": string }; Returns: Json
                           },
"assign_role":
{ Args: { "p_role_key": string,"p_user_id": string }; Returns: undefined
                           },
"booking_transition_allowed":
{ Args: { "p_from": string,"p_to": string }; Returns: boolean
                           },
"confirm_newsletter":
{ Args: { "p_token_hash": string }; Returns: string
                           },
"content_revision_permission":
{ Args: { "p_entity": string,"p_entity_id": string }; Returns: string
                           },
"create_order":
{ Args: { "p_client_request_id"?: string,"p_order": Json }; Returns: Json
                           },
"create_staff_invitation":
{ Args: { "p_email": string,"p_expires_at": string,"p_role_key": string,"p_token_hash": string }; Returns: string
                           },
"current_user_status":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"draw_giveaway_winner":
{ Args: { "p_giveaway_id": string,"p_n"?: number }; Returns: {
              "country": string,"email": string,"entry_id": string,"name": string
            }[]
                           },
"exclusive_content_teasers":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"kind": string,"published_at": string,"required_tier": string,"summary": string,"title": string
            }[]
                           },
"expire_unpaid_orders":
{ Args: { "p_days"?: number }; Returns: {
              "currency": string,"customer_name": string,"email": string,"order_number": string,"total_cents": number,"user_id": string
            }[]
                           },
"has_permission":
{ Args: { "p_permission": string }; Returns: boolean
                           },
"has_tier":
{ Args: { "p_tier": string }; Returns: boolean
                           },
"is_active_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"my_permissions":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"my_roles":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"my_sessions":
{ Args: Record<PropertyKey, never>; Returns: {
              "aal": string,"created_at": string,"id": string,"ip": string,"is_current": boolean,"refreshed_at": string,"updated_at": string,"user_agent": string
            }[]
                           },
"provision_super_admin":
{ Args: { "p_email": string,"p_force"?: boolean }; Returns: string
                           },
"publish_page":
{ Args: { "p_id": string,"p_publish_at"?: string }; Returns: Json
                           },
"published_page":
{ Args: { "p_locale"?: string,"p_slug": string }; Returns: Json
                           },
"published_pages":
{ Args: Record<PropertyKey, never>; Returns: {
              "locale": string,"published_at": string,"slug": string,"title": string
            }[]
                           },
"purge_expired_logs":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"purge_soft_deleted":
{ Args: { "p_older_than"?: string }; Returns: Json
                           },
"rate_limit_hit":
{ Args: { "p_key": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"register_download":
{ Args: { "p_order_item_id": string,"p_user_id": string }; Returns: string
                           },
"request_subscription":
{ Args: { "p_plan": string }; Returns: string
                           },
"restore_revision":
{ Args: { "p_entity": string,"p_entity_id": string,"p_version": number }; Returns: Json
                           },
"revoke_my_session":
{ Args: { "p_session_id": string }; Returns: boolean
                           },
"revoke_role":
{ Args: { "p_role_key": string,"p_user_id": string }; Returns: undefined
                           },
"revoke_staff_invitation":
{ Args: { "p_invitation_id": string }; Returns: undefined
                           },
"set_account_status":
{ Args: { "p_reason": string,"p_status": string,"p_user_id": string }; Returns: undefined
                           },
"set_order_payment_status":
{ Args: { "p_amount_cents": number,"p_currency": string,"p_number": string,"p_provider": string,"p_provider_event_id": string,"p_raw"?: Json,"p_status": string }; Returns: Json
                           },
"staff_reset_mfa":
{ Args: { "p_target": string }; Returns: Json
                           },
"staff_set_order_status":
{ Args: { "p_number": string,"p_status": string,"p_tracking"?: string }; Returns: Json
                           },
"system_health":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"unpublish_page":
{ Args: { "p_id": string }; Returns: Json
                           },
"unsubscribe_newsletter":
{ Args: { "p_token_hash": string }; Returns: string
                           },
"website_setting_is_public":
{ Args: { "p_key": string }; Returns: boolean
                           },
"website_setting_permission":
{ Args: { "p_key": string }; Returns: string
                           },
"write_audit_log":
{ Args: { "p_action": string,"p_entity": string,"p_entity_id": string,"p_meta": Json }; Returns: undefined
                           },
"write_audit_log_as":
{ Args: { "p_action": string,"p_actor_id": string,"p_entity": string,"p_entity_id": string,"p_ip_hash"?: string,"p_meta": Json }; Returns: undefined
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
