// Tipos de domínio espelhando o schema do Postgres (supabase/migrations).
// Quando houver projeto Supabase: `npm run db:types` gera types/database.ts.

export type MemberRole = 'owner' | 'admin' | 'operator';
export type MovementType = 'purchase' | 'sale' | 'loss' | 'adjustment' | 'reversal';
export type ProductUnit = 'un' | 'kg' | 'g' | 'l' | 'ml' | 'cx' | 'pct';
export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled';
export type StockStatusValue = 'ok' | 'low' | 'zero';

export interface Organization {
  id: string;
  name: string;
  trade_name: string | null;
  document: string | null;
  segment: string;
  phone: string | null;
  city: string | null;
  state: string | null;
  logo_url: string | null;
  timezone: string;
  allow_negative_stock: boolean;
}

export interface Subscription {
  organization_id: string;
  plan: 'trial' | 'essential' | 'team';
  status: SubscriptionStatus;
  trial_ends_at: string | null;
  current_period_end: string | null;
  customer_id: string | null;
  subscription_id: string | null;
}

export interface Category {
  id: string;
  name: string;
  color: string;
}

/** Linha de v_stock_overview (cost_price/stock_value vêm nulos para operador). */
export interface StockRow {
  id: string;
  organization_id: string;
  category_id: string | null;
  name: string;
  sku: string | null;
  barcode: string | null;
  unit: ProductUnit;
  image_path: string | null;
  is_archived: boolean;
  sale_price: number;
  min_stock: number;
  current_stock: number;
  cost_price: number | null;
  stock_value: number | null;
  status: StockStatusValue;
  suggested_qty: number;
}

export interface ProductDetail extends StockRow {
  description: string | null;
}

export interface MovementRow {
  id: string;
  organization_id: string;
  product_id: string;
  product_name: string;
  product_unit: ProductUnit;
  category_id: string | null;
  type: MovementType;
  quantity: number;
  direction: 1 | -1;
  unit_cost: number | null;
  unit_price: number;
  total_value: number | null;
  balance_after: number;
  reason: string | null;
  note: string | null;
  reversed_movement_id: string | null;
  created_by: string;
  created_by_name: string | null;
  occurred_at: string;
  is_reversed: boolean;
  reversal_id: string | null;
}

export interface DashboardKpis {
  stock_value: number | null;
  products_count: number;
  low_count: number;
  zero_count: number;
  sales_today_qty: number;
  sales_today_value: number | null;
  loss_month_value: number | null;
  loss_by_reason: { reason: string; qty: number; value: number }[] | null;
  sparkline_sales: number[];
}

export interface DailyPoint {
  day: string;
  purchase_value: number | null;
  sale_value: number | null;
  loss_value: number | null;
  purchase_qty: number | null;
  sale_qty: number | null;
  loss_qty: number | null;
}

export interface TopProduct {
  product_id: string;
  name: string;
  unit: ProductUnit;
  qty_sold: number;
  value_sold: number | null;
}

export interface Member {
  user_id: string;
  role: MemberRole;
  full_name: string | null;
  email: string | null;
  created_at: string;
}

export interface InvitationRow {
  id: string;
  email: string;
  role: MemberRole;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
}

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };
