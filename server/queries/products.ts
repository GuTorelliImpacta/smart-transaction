import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { Category, ProductDetail, StockRow } from '@/types/domain';

export const PAGE_SIZE = 20;

const STOCK_COLUMNS =
  'id, organization_id, category_id, name, sku, barcode, unit, image_path, is_archived, sale_price, min_stock, current_stock, cost_price, stock_value, status, suggested_qty';

export interface ProductFilters {
  q?: string;
  category?: string;
  status?: 'ok' | 'low' | 'zero' | 'alert';
  archived?: boolean;
  sort?: 'name' | 'stock' | 'value';
  dir?: 'asc' | 'desc';
  page?: number;
}

/** Remove caracteres que quebrariam o filtro .or() do PostgREST. */
function sanitizeSearch(q: string) {
  return q.replace(/[,()%*\\]/g, ' ').trim().slice(0, 80);
}

export async function listProducts(orgId: string, f: ProductFilters = {}) {
  const supabase = await createClient();
  const page = Math.max(1, f.page ?? 1);
  let query = supabase
    .from('v_stock_overview')
    .select(STOCK_COLUMNS, { count: 'exact' })
    .eq('organization_id', orgId)
    .eq('is_archived', Boolean(f.archived));

  if (f.q) {
    const s = sanitizeSearch(f.q);
    if (s) query = query.or(`name.ilike.%${s}%,sku.ilike.%${s}%,barcode.ilike.%${s}%`);
  }
  if (f.category) query = query.eq('category_id', f.category);
  if (f.status === 'alert') query = query.in('status', ['low', 'zero']);
  else if (f.status) query = query.eq('status', f.status);

  const sortCol = f.sort === 'stock' ? 'current_stock' : f.sort === 'value' ? 'stock_value' : 'name';
  query = query
    .order(sortCol, { ascending: (f.dir ?? 'asc') === 'asc', nullsFirst: false })
    .order('id')
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const { data, count, error } = await query;
  if (error) throw error;
  return { rows: (data ?? []) as unknown as StockRow[], total: count ?? 0, page, pageSize: PAGE_SIZE };
}

export async function getProduct(orgId: string, id: string): Promise<ProductDetail | null> {
  const supabase = await createClient();
  const [{ data: stock }, { data: pub }] = await Promise.all([
    supabase.from('v_stock_overview').select(STOCK_COLUMNS).eq('organization_id', orgId).eq('id', id).maybeSingle(),
    supabase.from('v_products_public').select('description').eq('id', id).maybeSingle(),
  ]);
  if (!stock) return null;
  return { ...(stock as unknown as StockRow), description: (pub?.description as string | null) ?? null };
}

export async function listCategories(orgId: string): Promise<Category[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('categories').select('id, name, color').eq('organization_id', orgId).order('name');
  return (data ?? []) as Category[];
}

/** URLs assinadas (1h) para as imagens dos produtos da página. */
export async function signImages(paths: (string | null)[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from('product-images').createSignedUrls(unique, 3600);
  const out: Record<string, string> = {};
  data?.forEach((d) => {
    if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  });
  return out;
}

export async function alertCount(orgId: string): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from('v_stock_overview')
    .select('id', { count: 'exact', head: true })
    .eq('organization_id', orgId)
    .eq('is_archived', false)
    .in('status', ['low', 'zero']);
  return count ?? 0;
}
