// Gerado a partir do projeto Supabase nanejhcwoojhcrjxqgrv (generate_typescript_types).
// Regenere com: npm run db:types
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type MemberRole = 'owner' | 'admin' | 'operator';
type MovementType = 'purchase' | 'sale' | 'loss' | 'adjustment' | 'reversal';
type ProductUnit = 'un' | 'kg' | 'g' | 'l' | 'ml' | 'cx' | 'pct';
type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled';

type MovementRow = {
  balance_after: number;
  created_at: string;
  created_by: string;
  direction: number;
  id: string;
  idempotency_key: string | null;
  note: string | null;
  occurred_at: string;
  organization_id: string;
  product_id: string;
  quantity: number;
  reason: string | null;
  reversed_movement_id: string | null;
  total_value: number;
  type: MovementType;
  unit_cost: number;
  unit_price: number;
};

type OrganizationRow = {
  allow_negative_stock: boolean;
  city: string | null;
  created_at: string;
  created_by: string | null;
  document: string | null;
  id: string;
  logo_url: string | null;
  name: string;
  phone: string | null;
  segment: string;
  state: string | null;
  timezone: string;
  trade_name: string | null;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      audit_logs: {
        Row: { action: string; actor_id: string | null; created_at: string; diff: Json | null; entity: string; entity_id: string | null; id: string; organization_id: string };
        Insert: { action: string; actor_id?: string | null; created_at?: string; diff?: Json | null; entity: string; entity_id?: string | null; id?: string; organization_id: string };
        Update: Partial<{ action: string; actor_id: string | null; created_at: string; diff: Json | null; entity: string; entity_id: string | null; id: string; organization_id: string }>;
        Relationships: [];
      };
      categories: {
        Row: { color: string; created_at: string; id: string; name: string; organization_id: string; updated_at: string };
        Insert: { color?: string; created_at?: string; id?: string; name: string; organization_id: string; updated_at?: string };
        Update: Partial<{ color: string; created_at: string; id: string; name: string; organization_id: string; updated_at: string }>;
        Relationships: [];
      };
      invitations: {
        Row: { accepted_at: string | null; created_at: string; email: string; expires_at: string; id: string; invited_by: string | null; organization_id: string; revoked_at: string | null; role: MemberRole; token_hash: string; updated_at: string };
        Insert: { accepted_at?: string | null; created_at?: string; email: string; expires_at?: string; id?: string; invited_by?: string | null; organization_id: string; revoked_at?: string | null; role: MemberRole; token_hash: string; updated_at?: string };
        Update: Partial<{ accepted_at: string | null; created_at: string; email: string; expires_at: string; id: string; invited_by: string | null; organization_id: string; revoked_at: string | null; role: MemberRole; token_hash: string; updated_at: string }>;
        Relationships: [];
      };
      memberships: {
        Row: { created_at: string; id: string; organization_id: string; role: MemberRole; updated_at: string; user_id: string };
        Insert: { created_at?: string; id?: string; organization_id: string; role: MemberRole; updated_at?: string; user_id: string };
        Update: Partial<{ created_at: string; id: string; organization_id: string; role: MemberRole; updated_at: string; user_id: string }>;
        Relationships: [];
      };
      organizations: {
        Row: OrganizationRow;
        Insert: Partial<OrganizationRow> & { name: string };
        Update: Partial<OrganizationRow>;
        Relationships: [];
      };
      plan_limits: {
        Row: { email_digest: boolean; label: string; max_products: number | null; max_users: number | null; plan: string; price_month: number };
        Insert: { email_digest?: boolean; label: string; max_products?: number | null; max_users?: number | null; plan: string; price_month?: number };
        Update: Partial<{ email_digest: boolean; label: string; max_products: number | null; max_users: number | null; plan: string; price_month: number }>;
        Relationships: [];
      };
      products: {
        Row: { barcode: string | null; category_id: string | null; cost_price: number; created_at: string; current_stock: number; description: string | null; id: string; image_path: string | null; is_archived: boolean; min_stock: number; name: string; organization_id: string; sale_price: number; sku: string | null; unit: ProductUnit; updated_at: string };
        Insert: { barcode?: string | null; category_id?: string | null; cost_price?: number; created_at?: string; current_stock?: number; description?: string | null; id?: string; image_path?: string | null; is_archived?: boolean; min_stock?: number; name: string; organization_id: string; sale_price?: number; sku?: string | null; unit?: ProductUnit; updated_at?: string };
        Update: Partial<{ barcode: string | null; category_id: string | null; cost_price: number; created_at: string; current_stock: number; description: string | null; id: string; image_path: string | null; is_archived: boolean; min_stock: number; name: string; organization_id: string; sale_price: number; sku: string | null; unit: ProductUnit; updated_at: string }>;
        Relationships: [];
      };
      profiles: {
        Row: { avatar_url: string | null; created_at: string; full_name: string | null; id: string; last_organization_id: string | null; phone: string | null; updated_at: string };
        Insert: { avatar_url?: string | null; created_at?: string; full_name?: string | null; id: string; last_organization_id?: string | null; phone?: string | null; updated_at?: string };
        Update: Partial<{ avatar_url: string | null; created_at: string; full_name: string | null; id: string; last_organization_id: string | null; phone: string | null; updated_at: string }>;
        Relationships: [];
      };
      stock_movements: {
        Row: MovementRow;
        Insert: Partial<MovementRow> & { balance_after: number; created_by: string; direction: number; organization_id: string; product_id: string; quantity: number; type: MovementType };
        Update: Partial<MovementRow>;
        Relationships: [];
      };
      stripe_events: {
        Row: { id: string; processed_at: string; type: string };
        Insert: { id: string; processed_at?: string; type: string };
        Update: Partial<{ id: string; processed_at: string; type: string }>;
        Relationships: [];
      };
      subscriptions: {
        Row: { created_at: string; current_period_end: string | null; customer_id: string | null; id: string; organization_id: string; plan: string; provider: string; status: SubscriptionStatus; subscription_id: string | null; trial_ends_at: string | null; updated_at: string };
        Insert: { created_at?: string; current_period_end?: string | null; customer_id?: string | null; id?: string; organization_id: string; plan?: string; provider?: string; status?: SubscriptionStatus; subscription_id?: string | null; trial_ends_at?: string | null; updated_at?: string };
        Update: Partial<{ created_at: string; current_period_end: string | null; customer_id: string | null; id: string; organization_id: string; plan: string; provider: string; status: SubscriptionStatus; subscription_id: string | null; trial_ends_at: string | null; updated_at: string }>;
        Relationships: [];
      };
    };
    Views: {
      v_daily_movements: {
        Row: { day: string | null; loss_qty: number | null; loss_value: number | null; organization_id: string | null; purchase_qty: number | null; purchase_value: number | null; sale_qty: number | null; sale_value: number | null };
        Relationships: [];
      };
      v_movement_effects: {
        Row: { day: string | null; effect_type: MovementType | null; occurred_at: string | null; organization_id: string | null; product_id: string | null; quantity: number | null; reason: string | null; sign: number | null; value: number | null };
        Relationships: [];
      };
      v_movements: {
        Row: { balance_after: number | null; category_id: string | null; created_at: string | null; created_by: string | null; created_by_name: string | null; direction: number | null; id: string | null; is_reversed: boolean | null; note: string | null; occurred_at: string | null; organization_id: string | null; product_id: string | null; product_name: string | null; product_unit: ProductUnit | null; quantity: number | null; reason: string | null; reversal_id: string | null; reversed_movement_id: string | null; total_value: number | null; type: MovementType | null; unit_cost: number | null; unit_price: number | null };
        Relationships: [];
      };
      v_products_public: {
        Row: { barcode: string | null; category_id: string | null; created_at: string | null; current_stock: number | null; description: string | null; id: string | null; image_path: string | null; is_archived: boolean | null; min_stock: number | null; name: string | null; organization_id: string | null; sale_price: number | null; sku: string | null; unit: ProductUnit | null; updated_at: string | null };
        Relationships: [];
      };
      v_stock_overview: {
        Row: { barcode: string | null; category_id: string | null; cost_price: number | null; current_stock: number | null; id: string | null; image_path: string | null; is_archived: boolean | null; min_stock: number | null; name: string | null; organization_id: string | null; sale_price: number | null; sku: string | null; status: string | null; stock_value: number | null; suggested_qty: number | null; unit: ProductUnit | null };
        Relationships: [];
      };
      v_top_products_30d: {
        Row: { name: string | null; organization_id: string | null; product_id: string | null; qty_sold: number | null; rank: number | null; unit: ProductUnit | null; value_sold: number | null };
        Relationships: [];
      };
    };
    Functions: {
      accept_invitation: { Args: { p_token: string }; Returns: string };
      create_invitation: { Args: { p_email: string; p_org: string; p_role: MemberRole }; Returns: { expires_at: string; invitation_id: string; token: string }[] };
      create_organization: { Args: { p_city?: string; p_document?: string; p_logo_url?: string; p_name: string; p_phone?: string; p_segment?: string; p_state?: string }; Returns: OrganizationRow };
      dashboard_kpis: { Args: { p_org: string }; Returns: Json };
      delete_organization: { Args: { p_org: string }; Returns: undefined };
      digest_targets: { Args: Record<PropertyKey, never>; Returns: { items: Json; organization_id: string; organization_name: string; recipients: string[] }[] };
      get_invitation: { Args: { p_token: string }; Returns: { email: string; organization_name: string; role: MemberRole; status: string }[] };
      has_role: { Args: { org: string; roles: string[] }; Returns: boolean };
      is_member: { Args: { org: string }; Returns: boolean };
      list_members: { Args: { p_org: string }; Returns: { created_at: string; email: string; full_name: string; role: MemberRole; user_id: string }[] };
      org_access: { Args: { p_org: string }; Returns: Json };
      org_can_write: { Args: { org: string }; Returns: boolean };
      register_batch_movements: { Args: { p_idempotency_key?: string; p_items: Json }; Returns: MovementRow[] };
      register_movement: { Args: { p_idempotency_key?: string; p_note?: string; p_occurred_at?: string; p_product_id: string; p_quantity: number; p_reason?: string; p_type: MovementType; p_unit_value?: number }; Returns: MovementRow };
      remove_member: { Args: { p_org: string; p_user: string }; Returns: undefined };
      reverse_movement: { Args: { p_idempotency_key?: string; p_movement_id: string; p_reason: string }; Returns: MovementRow };
      revoke_invitation: { Args: { p_invitation_id: string }; Returns: undefined };
      segment_categories: { Args: { p_segment: string }; Returns: string[] };
      set_current_organization: { Args: { p_org: string }; Returns: undefined };
      set_member_role: { Args: { p_org: string; p_role: MemberRole; p_user: string }; Returns: undefined };
      shares_org_with: { Args: { other: string }; Returns: boolean };
      transfer_ownership: { Args: { p_new_owner: string; p_org: string }; Returns: undefined };
    };
    Enums: {
      member_role: MemberRole;
      movement_type: MovementType;
      product_unit: ProductUnit;
      subscription_status: SubscriptionStatus;
    };
    CompositeTypes: { [_ in never]: never };
  };
};
