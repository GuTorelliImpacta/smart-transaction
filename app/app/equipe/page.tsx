import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page';
import { TeamPanel } from '@/components/team/team-panel';
import { requireAdmin } from '@/server/queries/context';
import { getTeam } from '@/server/queries/team';

export const metadata: Metadata = { title: 'Equipe' };

export default async function TeamPage() {
  const ctx = await requireAdmin();
  const { members, invitations } = await getTeam(ctx.org.id);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Equipe" description="Convide quem trabalha com você. Cada movimentação mostra quem registrou." />
      <TeamPanel members={members} invitations={invitations} me={ctx.user.id} myRole={ctx.org.role} tz={ctx.org.timezone} limit={ctx.access.max_users} />
    </div>
  );
}
