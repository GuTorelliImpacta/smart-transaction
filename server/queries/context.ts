import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { MemberRole, Organization } from '@/types/domain';

export interface OrgAccess {
  status: 'trialing' | 'active' | 'past_due' | 'canceled';
  plan: 'trial' | 'essential' | 'team';
  plan_label: string;
  trial_ends_at: string | null;
  current_period_end: string | null;
  can_write: boolean;
  max_users: number | null;
  max_products: number | null;
  has_customer: boolean;
  role: MemberRole;
}

export interface AppContext {
  user: { id: string; email: string };
  profile: { full_name: string | null; avatar_url: string | null };
  organizations: (Organization & { role: MemberRole })[];
  org: Organization & { role: MemberRole };
  access: OrgAccess;
  isAdmin: boolean; // owner ou admin
  isOwner: boolean;
}

const ORG_COLUMNS =
  'id, name, trade_name, document, segment, phone, city, state, logo_url, timezone, allow_negative_stock';

/** Usuário logado + perfil + empresas, sem exigir empresa (usado no onboarding). */
export const getUserContext = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;

  const [{ data: profile }, { data: memberships }] = await Promise.all([
    supabase.from('profiles').select('full_name, avatar_url, last_organization_id').eq('id', user.id).maybeSingle(),
    supabase.from('memberships').select(`role, organization:organizations(${ORG_COLUMNS})`).eq('user_id', user.id),
  ]);

  const organizations = ((memberships ?? []) as unknown as { role: MemberRole; organization: Organization }[])
    .filter((m) => m.organization)
    .map((m) => ({ ...m.organization, role: m.role }));

  return {
    user: { id: user.id, email: user.email ?? '' },
    profile: { full_name: profile?.full_name ?? null, avatar_url: profile?.avatar_url ?? null },
    lastOrganizationId: (profile?.last_organization_id as string | null) ?? null,
    organizations,
  };
});

/** Contexto completo da área logada. Redireciona para login/onboarding quando falta algo. */
export const getAppContext = cache(async (): Promise<AppContext> => {
  const base = await getUserContext();
  if (!base) redirect('/login');
  if (base.organizations.length === 0) redirect('/onboarding');

  const org = base.organizations.find((o) => o.id === base.lastOrganizationId) ?? base.organizations[0];
  const supabase = await createClient();
  const { data: access, error } = await supabase.rpc('org_access', { p_org: org.id });
  if (error || !access) redirect('/onboarding');

  return {
    user: base.user,
    profile: base.profile,
    organizations: base.organizations,
    org,
    access: access as OrgAccess,
    isAdmin: org.role === 'owner' || org.role === 'admin',
    isOwner: org.role === 'owner',
  };
});

export async function requireAdmin(): Promise<AppContext> {
  const ctx = await getAppContext();
  if (!ctx.isAdmin) redirect('/app');
  return ctx;
}

export async function requireOwner(): Promise<AppContext> {
  const ctx = await getAppContext();
  if (!ctx.isOwner) redirect('/app');
  return ctx;
}
