'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { MAX_IMPORT_BYTES, parseProductsCsv } from '@/lib/import';
import { friendlyError } from '@/lib/messages';
import { productSchema } from '@/lib/validations/product';
import { getAppContext } from '@/server/queries/context';
import type { ActionResult } from '@/types/domain';
import { fail, zodFail } from './helpers';

async function requireAdminCtx() {
  const ctx = await getAppContext();
  if (!ctx.isAdmin) return null;
  return ctx;
}
const NOT_ADMIN = { ok: false, error: 'Só dono e admin mexem no cadastro de produtos.' } as const;

export async function createProduct(input: unknown, id?: string, imagePath?: string | null): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireAdminCtx();
  if (!ctx) return NOT_ADMIN;
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  const supabase = await createClient();
  const productId = id ?? randomUUID();

  const { error } = await supabase.from('products').insert({
    id: productId,
    organization_id: ctx.org.id,
    name: v.name,
    unit: v.unit,
    min_stock: v.min_stock,
    description: v.description ?? null,
    category_id: v.category_id ?? null,
    sku: v.sku ?? null,
    barcode: v.barcode ?? null,
    cost_price: v.cost_price,
    sale_price: v.sale_price,
    image_path: imagePath ?? null,
  });
  if (error) return fail(error);

  // Estoque inicial vira um ajuste (nunca um saldo digitado direto).
  if (v.initial_stock && v.initial_stock > 0) {
    const { error: mErr } = await supabase.rpc('register_movement', {
      p_product_id: productId,
      p_type: 'adjustment',
      p_quantity: v.initial_stock,
      p_reason: 'Estoque inicial',
      p_idempotency_key: randomUUID(),
    });
    if (mErr) {
      await supabase.from('products').delete().eq('id', productId);
      return fail(mErr);
    }
  }
  revalidatePath('/app', 'layout');
  return { ok: true, data: { id: productId }, message: `${v.name} cadastrado.` };
}

export async function updateProduct(id: string, input: unknown, imagePath?: string | null): Promise<ActionResult> {
  const ctx = await requireAdminCtx();
  if (!ctx) return NOT_ADMIN;
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  const supabase = await createClient();

  const patch: Record<string, unknown> = {
    name: v.name,
    unit: v.unit,
    min_stock: v.min_stock,
    description: v.description ?? null,
    category_id: v.category_id ?? null,
    sku: v.sku ?? null,
    barcode: v.barcode ?? null,
    cost_price: v.cost_price,
    sale_price: v.sale_price,
  };
  let oldImage: string | null = null;
  if (imagePath !== undefined) {
    const { data: cur } = await supabase.from('products').select('image_path').eq('id', id).maybeSingle();
    oldImage = (cur?.image_path as string | null) ?? null;
    patch.image_path = imagePath;
  }
  const { error } = await supabase.from('products').update(patch).eq('id', id).eq('organization_id', ctx.org.id);
  if (error) return fail(error);
  if (oldImage && oldImage !== imagePath) await supabase.storage.from('product-images').remove([oldImage]);
  revalidatePath('/app', 'layout');
  return { ok: true, data: undefined, message: 'Produto salvo.' };
}

export async function setArchived(id: string, archived: boolean): Promise<ActionResult> {
  const ctx = await requireAdminCtx();
  if (!ctx) return NOT_ADMIN;
  const supabase = await createClient();
  const { error } = await supabase.from('products').update({ is_archived: archived }).eq('id', id).eq('organization_id', ctx.org.id);
  if (error) return fail(error);
  revalidatePath('/app', 'layout');
  return { ok: true, data: undefined, message: archived ? 'Produto arquivado.' : 'Produto de volta à lista.' };
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  const ctx = await requireAdminCtx();
  if (!ctx) return NOT_ADMIN;
  const supabase = await createClient();
  const { data: cur } = await supabase.from('products').select('image_path').eq('id', id).maybeSingle();
  const { error } = await supabase.from('products').delete().eq('id', id).eq('organization_id', ctx.org.id);
  if (error) return fail(error);
  if (cur?.image_path) await supabase.storage.from('product-images').remove([cur.image_path as string]);
  revalidatePath('/app', 'layout');
  return { ok: true, data: undefined, message: 'Produto excluído.' };
}

export interface ImportReport {
  created: number;
  skipped: { line: number; errors: string[] }[];
  stoppedByPlan: boolean;
}

export async function importProducts(csv: string): Promise<ActionResult<ImportReport>> {
  const ctx = await requireAdminCtx();
  if (!ctx) return NOT_ADMIN;
  if (csv.length > MAX_IMPORT_BYTES) return { ok: false, error: 'Arquivo grande demais. O limite é 1 MB.' };

  const parsed = parseProductsCsv(csv);
  if (parsed.headerError) return { ok: false, error: parsed.headerError };

  const supabase = await createClient();
  const orgId = ctx.org.id;
  const skipped: ImportReport['skipped'] = parsed.rows.filter((r) => !r.data).map((r) => ({ line: r.line, errors: r.errors }));
  const valid = parsed.rows.filter((r) => r.data);

  // SKUs e códigos que já existem na empresa
  const { data: existing } = await supabase.from('products').select('sku, barcode').eq('organization_id', orgId);
  const haveSku = new Set((existing ?? []).map((e) => (e.sku as string | null)?.toLowerCase()).filter(Boolean));
  const haveBar = new Set((existing ?? []).map((e) => e.barcode as string | null).filter(Boolean));

  // categorias por nome (cria as que faltam)
  const { data: cats } = await supabase.from('categories').select('id, name').eq('organization_id', orgId);
  const catId = new Map((cats ?? []).map((c) => [(c.name as string).toLowerCase(), c.id as string]));
  const missing = [...new Set(valid.map((r) => r.data!.category).filter((c): c is string => !!c && !catId.has(c.toLowerCase())))];
  if (missing.length) {
    const { data: created } = await supabase
      .from('categories')
      .insert(missing.map((name) => ({ organization_id: orgId, name })))
      .select('id, name');
    created?.forEach((c) => catId.set((c.name as string).toLowerCase(), c.id as string));
  }

  const toInsert: { id: string; row: (typeof valid)[number] }[] = [];
  for (const r of valid) {
    const d = r.data!;
    if (d.sku && haveSku.has(d.sku.toLowerCase())) skipped.push({ line: r.line, errors: ['SKU já existe nos seus produtos.'] });
    else if (d.barcode && haveBar.has(d.barcode)) skipped.push({ line: r.line, errors: ['Código de barras já existe nos seus produtos.'] });
    else toInsert.push({ id: randomUUID(), row: r });
  }

  let created = 0;
  let stoppedByPlan = false;
  const batchSize = 100;
  for (let i = 0; i < toInsert.length && !stoppedByPlan; i += batchSize) {
    const slice = toInsert.slice(i, i + batchSize);
    const records = slice.map(({ id, row }) => {
      const d = row.data!;
      return {
        id,
        organization_id: orgId,
        name: d.name,
        unit: d.unit,
        min_stock: d.min_stock,
        category_id: d.category ? catId.get(d.category.toLowerCase()) ?? null : null,
        sku: d.sku,
        barcode: d.barcode,
        cost_price: d.cost_price,
        sale_price: d.sale_price,
        description: d.description,
      };
    });
    const { error } = await supabase.from('products').insert(records);
    if (!error) {
      created += slice.length;
      continue;
    }
    // lote falhou: tenta linha a linha para apontar o culpado
    for (const { id, row } of slice) {
      const rec = records.find((r) => r.id === id)!;
      const { error: e1 } = await supabase.from('products').insert(rec);
      if (!e1) created++;
      else if (/plan_limit_products/.test(e1.message)) {
        stoppedByPlan = true;
        skipped.push({ line: row.line, errors: [friendlyError(e1)] });
        break;
      } else skipped.push({ line: row.line, errors: [friendlyError(e1)] });
    }
  }

  // estoque inicial: ajustes em lote para os produtos criados
  const insertedIds = new Set<string>();
  if (created > 0) {
    const { data: rows } = await supabase.from('products').select('id').in('id', toInsert.map((t) => t.id));
    rows?.forEach((r) => insertedIds.add(r.id as string));
  }
  const stockItems = toInsert
    .filter((t) => insertedIds.has(t.id) && t.row.data!.initial_stock > 0)
    .map((t) => ({ product_id: t.id, type: 'adjustment', quantity: t.row.data!.initial_stock, reason: 'Estoque inicial (importação)' }));
  for (let i = 0; i < stockItems.length; i += 100) {
    const { error } = await supabase.rpc('register_batch_movements', {
      p_items: stockItems.slice(i, i + 100),
      p_idempotency_key: randomUUID(),
    });
    if (error) skipped.push({ line: 0, errors: [`Estoque inicial de alguns produtos não foi lançado: ${friendlyError(error)}`] });
  }

  revalidatePath('/app', 'layout');
  skipped.sort((a, b) => a.line - b.line);
  return { ok: true, data: { created, skipped, stoppedByPlan } };
}
