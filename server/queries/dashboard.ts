import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { DailyPoint, DashboardKpis, StockRow, TopProduct } from '@/types/domain';

export async function getDashboard(orgId: string, days: 7 | 30 | 90) {
  const supabase = await createClient();
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

  const [kpis, daily, top, restock] = await Promise.all([
    supabase.rpc('dashboard_kpis', { p_org: orgId }),
    supabase
      .from('v_daily_movements')
      .select('day, purchase_value, sale_value, loss_value, purchase_qty, sale_qty, loss_qty')
      .eq('organization_id', orgId)
      .gte('day', since)
      .order('day'),
    supabase
      .from('v_top_products_30d')
      .select('product_id, name, unit, qty_sold, value_sold')
      .eq('organization_id', orgId)
      .order('qty_sold', { ascending: false })
      .limit(10),
    supabase
      .from('v_stock_overview')
      .select('id, name, unit, current_stock, min_stock, status, suggested_qty')
      .eq('organization_id', orgId)
      .eq('is_archived', false)
      .in('status', ['low', 'zero'])
      .order('current_stock')
      .limit(8),
  ]);

  return {
    kpis: (kpis.data ?? null) as DashboardKpis | null,
    daily: (daily.data ?? []) as unknown as DailyPoint[],
    top: (top.data ?? []) as unknown as TopProduct[],
    restock: (restock.data ?? []) as unknown as Pick<
      StockRow,
      'id' | 'name' | 'unit' | 'current_stock' | 'min_stock' | 'status' | 'suggested_qty'
    >[],
  };
}

export async function listRestock(orgId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('v_stock_overview')
    .select('id, name, sku, unit, current_stock, min_stock, status, suggested_qty, cost_price')
    .eq('organization_id', orgId)
    .eq('is_archived', false)
    .in('status', ['low', 'zero'])
    .order('current_stock')
    .limit(500);
  return (data ?? []) as unknown as (Pick<StockRow, 'id' | 'name' | 'sku' | 'unit' | 'current_stock' | 'min_stock' | 'status' | 'suggested_qty' | 'cost_price'>)[];
}
