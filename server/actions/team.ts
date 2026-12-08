'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { inviteEmail, sendEmail } from '@/lib/email';
import { inviteSchema } from '@/lib/validations/team';
import { getAppContext } from '@/server/queries/context';
import type { ActionResult, MemberRole } from '@/types/domain';
import { fail, getOrigin, zodFail } from './helpers';

interface InviteResult {
  link: string;
  emailSent: boolean;
}

async function createAndSend(orgId: string, orgName: string, inviterName: string, email: string, role: 'admin' | 'operator'): Promise<ActionResult<InviteResult>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_invitation', { p_org: orgId, p_email: email, p_role: role });
  if (error) return fail(error);
  const row = (data as { token: string }[])[0];
  const link = `${await getOrigin()}/convite/${row.token}`;
  const emailSent = await sendEmail({
    to: email,
    subject: `${inviterName} convidou você para ${orgName} no Smart Transaction`,
    html: inviteEmail(orgName, inviterName, link),
  });
  revalidatePath('/app/equipe');
  return { ok: true, data: { link, emailSent } };
}

export async function inviteMember(input: unknown): Promise<ActionResult<InviteResult>> {
  const ctx = await getAppContext();
  if (!ctx.isAdmin) return { ok: false, error: 'Só dono e admin convidam pessoas.' };
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  return createAndSend(ctx.org.id, ctx.org.name, ctx.profile.full_name ?? 'Alguém da equipe', parsed.data.email, parsed.data.role);
}

export async function resendInvitation(invitationId: string): Promise<ActionResult<InviteResult>> {
  const ctx = await getAppContext();
  if (!ctx.isAdmin) return { ok: false, error: 'Só dono e admin convidam pessoas.' };
  const supabase = await createClient();
  const { data } = await supabase.from('invitations').select('email, role').eq('id', invitationId).eq('organization_id', ctx.org.id).maybeSingle();
  if (!data) return { ok: false, error: 'Convite não encontrado.' };
  return createAndSend(ctx.org.id, ctx.org.name, ctx.profile.full_name ?? 'Alguém da equipe', data.email as string, data.role as 'admin' | 'operator');
}

export async function revokeInvitation(invitationId: string): Promise<ActionResult> {
  await getAppContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc('revoke_invitation', { p_invitation_id: invitationId });
  if (error) return fail(error);
  revalidatePath('/app/equipe');
  return { ok: true, data: undefined, message: 'Convite revogado.' };
}

export async function changeMemberRole(userId: string, role: MemberRole): Promise<ActionResult> {
  const ctx = await getAppContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_member_role', { p_org: ctx.org.id, p_user: userId, p_role: role });
  if (error) return fail(error);
  revalidatePath('/app/equipe');
  return { ok: true, data: undefined, message: 'Papel atualizado.' };
}

export async function removeMember(userId: string): Promise<ActionResult> {
  const ctx = await getAppContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc('remove_member', { p_org: ctx.org.id, p_user: userId });
  if (error) return fail(error);
  revalidatePath('/app/equipe');
  return { ok: true, data: undefined, message: 'Pessoa removida da equipe.' };
}

export async function transferOwnership(userId: string): Promise<ActionResult> {
  const ctx = await getAppContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc('transfer_ownership', { p_org: ctx.org.id, p_new_owner: userId });
  if (error) return fail(error);
  revalidatePath('/app', 'layout');
  return { ok: true, data: undefined, message: 'Propriedade transferida. Você agora é admin.' };
}

export async function acceptInvitation(token: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc('accept_invitation', { p_token: token });
  if (error) return fail(error);
  redirect('/app');
}
