import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/app-shell';
import { daysUntil } from '@/lib/format';
import { msg } from '@/lib/messages';
import { alertCount } from '@/server/queries/products';
import { getAppContext } from '@/server/queries/context';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // O layout confere sessão, empresa e assinatura no servidor; o banco reforça em cada RPC.
  const ctx = await getAppContext();
  const alerts = await alertCount(ctx.org.id);

  let banner: { kind: 'trial' | 'readonly'; text: string } | null = null;
  if (!ctx.access.can_write) banner = { kind: 'readonly', text: msg.readOnlyBanner };
  else if (ctx.access.status === 'trialing' && ctx.access.trial_ends_at) {
    const left = daysUntil(ctx.access.trial_ends_at);
    if (left <= 3) banner = { kind: 'trial', text: msg.trialLeft(left) };
  } else if (ctx.access.status === 'past_due') {
    banner = { kind: 'trial', text: 'O último pagamento não passou. Atualize o cartão para não perder o acesso.' };
  }

  return (
    <AppShell
      info={{ orgId: ctx.org.id, orgName: ctx.org.name, timezone: ctx.org.timezone, role: ctx.org.role, isAdmin: ctx.isAdmin, canWrite: ctx.access.can_write, userId: ctx.user.id }}
      userName={ctx.profile.full_name ?? ''}
      userEmail={ctx.user.email}
      organizations={ctx.organizations.map((o) => ({ id: o.id, name: o.name, role: o.role }))}
      alerts={alerts}
      banner={banner}
    >
      {children}
    </AppShell>
  );
}
