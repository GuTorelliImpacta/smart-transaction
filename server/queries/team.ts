import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { InvitationRow, Member } from '@/types/domain';

export async function getTeam(orgId: string) {
  const supabase = await createClient();
  const [members, invites] = await Promise.all([
    supabase.rpc('list_members', { p_org: orgId }),
    supabase
      .from('invitations')
      .select('id, email, role, expires_at, accepted_at, revoked_at')
      .eq('organization_id', orgId)
      .is('accepted_at', null)
      .is('revoked_at', null)
      .order('created_at', { ascending: false }),
  ]);
  return {
    members: (members.data ?? []) as Member[],
    invitations: (invites.data ?? []) as InvitationRow[],
  };
}
