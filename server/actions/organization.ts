'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { organizationSchema, organizationSettingsSchema } from '@/lib/validations/organization';
import { getAppContext, getUserContext } from '@/server/queries/context';
import type { ActionResult } from '@/types/domain';
import { fail, zodFail } from './helpers';

export async function createOrganization(input: unknown): Promise<ActionResult> {
  const user = await getUserContext();
  if (!user) redirect('/login');
  const parsed = organizationSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc('create_organization', {
    p_name: v.name,
    p_segment: v.segment,
    p_phone: v.phone || null,
    p_city: v.city || null,
    p_state: v.state || null,
    p_document: v.document || null,
  });
  if (error) return fail(error);
  redirect('/app?bem-vindo=1');
}

export async function switchOrganization(orgId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_current_organization', { p_org: orgId });
  if (error) return fail(error);
  revalidatePath('/app', 'layout');
  redirect('/app');
}

export async function updateOrganization(input: unknown): Promise<ActionResult> {
  const ctx = await getAppContext();
  if (!ctx.isOwner) return { ok: false, error: 'Só o dono altera os dados da empresa.' };
  const parsed = organizationSettingsSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from('organizations')
    .update({
      name: v.name,
      trade_name: v.name,
      segment: v.segment,
      phone: v.phone || null,
      city: v.city || null,
      state: v.state || null,
      document: v.document || null,
      allow_negative_stock: v.allow_negative_stock,
    })
    .eq('id', ctx.org.id);
  if (error) return fail(error);
  revalidatePath('/app', 'layout');
  return { ok: true, data: undefined, message: 'Dados da empresa salvos.' };
}

export async function deleteOrganization(confirmName: string): Promise<ActionResult> {
  const ctx = await getAppContext();
  if (!ctx.isOwner) return { ok: false, error: 'Só o dono pode excluir a empresa.' };
  if (confirmName.trim().toLowerCase() !== ctx.org.name.trim().toLowerCase())
    return { ok: false, error: 'O nome digitado não confere com o da empresa.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('delete_organization', { p_org: ctx.org.id });
  if (error) return fail(error);
  redirect('/app');
}

export async function saveCategory(input: { id?: string; name: string; color?: string }): Promise<ActionResult> {
  const ctx = await getAppContext();
  if (!ctx.isAdmin) return { ok: false, error: 'Só dono e admin editam categorias.' };
  const name = input.name.trim();
  if (!name) return { ok: false, error: 'Dê um nome à categoria.' };
  const supabase = await createClient();
  const row = { organization_id: ctx.org.id, name, color: input.color || '#2F5BFF' };
  const { error } = input.id
    ? await supabase.from('categories').update({ name, color: row.color }).eq('id', input.id)
    : await supabase.from('categories').insert(row);
  if (error) return error.code === '23505' ? { ok: false, error: 'Já existe uma categoria com esse nome.' } : fail(error);
  revalidatePath('/app/configuracoes');
  return { ok: true, data: undefined };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  const ctx = await getAppContext();
  if (!ctx.isAdmin) return { ok: false, error: 'Só dono e admin editam categorias.' };
  const supabase = await createClient();
  const { error } = await supabase.from('categories').delete().eq('id', id).eq('organization_id', ctx.org.id);
  if (error) return fail(error);
  revalidatePath('/app/configuracoes');
  return { ok: true, data: undefined };
}
