import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { MovementRow } from '@/types/domain';

export const MOVEMENTS_PAGE_SIZE = 25;

export interface MovementFilters {
  from?: string; // yyyy-mm-dd
  to?: string;
  type?: string;
  product?: string;
  category?: string;
  user?: string;
  page?: number;
}

const COLUMNS =
  'id, organization_id, product_id, product_name, product_unit, category_id, type, quantity, direction, unit_cost, unit_price, total_value, balance_after, reason, note, reversed_movement_id, created_by, created_by_name, occurred_at, is_reversed, reversal_id';

function dayStart(d: string, tz: string) {
  return new Date(`${d}T00:00:00${tzOffset(tz, d)}`).toISOString();
}
function dayEnd(d: string, tz: string) {
  return new Date(`${d}T23:59:59.999${tzOffset(tz, d)}`).toISOString();
}
/** Offset do fuso da empresa naquela data (ex.: -03:00). */
function tzOffset(tz: string, d: string) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' })
    .formatToParts(new Date(`${d}T12:00:00Z`))
    .find((p) => p.type === 'timeZoneName')?.value;
  const m = parts?.match(/GMT([+-]\d{2}):?(\d{2})?/);
  return m ? `${m[1]}:${m[2] ?? '00'}` : 'Z';
}

interface FilterBuilder {
  eq(column: string, value: string): FilterBuilder;
  gte(column: string, value: string): FilterBuilder;
  lte(column: string, value: string): FilterBuilder;
}

function applyFilters<T>(builder: T, f: MovementFilters, orgId: string, tz: string): T {
  let query = (builder as unknown as FilterBuilder).eq('organization_id', orgId);
  if (f.from) query = query.gte('occurred_at', dayStart(f.from, tz));
  if (f.to) query = query.lte('occurred_at', dayEnd(f.to, tz));
  if (f.type) query = query.eq('type', f.type);
  if (f.product) query = query.eq('product_id', f.product);
  if (f.category) query = query.eq('category_id', f.category);
  if (f.user) query = query.eq('created_by', f.user);
  return query as unknown as T;
}

export async function listMovements(orgId: string, tz: string, f: MovementFilters = {}) {
  const supabase = await createClient();
  const page = Math.max(1, f.page ?? 1);
  const query = applyFilters(supabase.from('v_movements').select(COLUMNS, { count: 'exact' }), f, orgId, tz)
    .order('occurred_at', { ascending: false })
    .order('id')
    .range((page - 1) * MOVEMENTS_PAGE_SIZE, page * MOVEMENTS_PAGE_SIZE - 1);
  const { data, count, error } = await query;
  if (error) throw error;
  return { rows: (data ?? []) as unknown as MovementRow[], total: count ?? 0, page, pageSize: MOVEMENTS_PAGE_SIZE };
}

/** Todas as linhas do filtro (para CSV), em lotes, com teto de segurança. */
export async function exportMovements(orgId: string, tz: string, f: MovementFilters = {}, limit = 20000) {
  const supabase = await createClient();
  const out: MovementRow[] = [];
  const step = 1000;
  for (let from = 0; from < limit; from += step) {
    const { data, error } = await applyFilters(supabase.from('v_movements').select(COLUMNS), f, orgId, tz)
      .order('occurred_at', { ascending: false })
      .order('id')
      .range(from, from + step - 1);
    if (error) throw error;
    out.push(...((data ?? []) as unknown as MovementRow[]));
    if (!data || data.length < step) break;
  }
  return out;
}

/** Totais do filtro: líquidos de estorno, por tipo efetivo. */
export function summarize(rows: MovementRow[]) {
  const acc = {
    purchase: { qty: 0, value: 0 },
    sale: { qty: 0, value: 0 },
    loss: { qty: 0, value: 0 },
  };
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const r of rows) {
    let eff: MovementRow['type'] = r.type;
    let sign = 1;
    if (r.type === 'reversal') {
      sign = -1;
      eff = byId.get(r.reversed_movement_id ?? '')?.type ?? eff;
    }
    if (eff === 'purchase' || eff === 'sale' || eff === 'loss') {
      acc[eff].qty += sign * Number(r.quantity);
      acc[eff].value += sign * Number(r.total_value ?? 0);
    }
  }
  return acc;
}

/** Totais agregados no banco para todo o filtro (não só a página). */
export async function movementTotals(orgId: string, tz: string, f: MovementFilters) {
  const rows = await exportMovements(orgId, tz, { ...f, page: undefined }, 5000);
  return summarize(rows);
}

export async function productTimeline(orgId: string, productId: string, limit = 50) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('v_movements')
    .select(COLUMNS)
    .eq('organization_id', orgId)
    .eq('product_id', productId)
    .order('occurred_at', { ascending: false })
    .limit(limit);
  return (data ?? []) as unknown as MovementRow[];
}
