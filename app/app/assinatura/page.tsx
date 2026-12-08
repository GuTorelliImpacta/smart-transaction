import type { Metadata } from 'next';
import { Card, CardBody } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page';
import { PlanCards, PortalButton } from '@/components/billing/plan-cards';
import { daysUntil, formatDate } from '@/lib/format';
import { openPortal } from '@/server/actions/billing';
import { requireOwner } from '@/server/queries/context';

export const metadata: Metadata = { title: 'Assinatura' };

const STATUS: Record<string, string> = { trialing: 'Em teste grátis', active: 'Ativa', past_due: 'Pagamento pendente', canceled: 'Cancelada' };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const ctx = await requireOwner();
  const sp = await searchParams;
  const a = ctx.access;
  const trialDays = a.trial_ends_at ? daysUntil(a.trial_ends_at) : 0;
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader title="Assinatura" description="Plano, cobrança e notas fiscais. O pagamento é feito no Stripe, com segurança." />
      {sp.ok && <p role="status" className="rounded-control bg-ok-bg px-3 py-2 text-ok">Pagamento recebido! Pode levar alguns segundos para o plano atualizar aqui.</p>}
      <Card><CardBody className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Situação</p>
          <p className="font-display text-2xl font-semibold">{STATUS[a.status]} · {a.plan_label}</p>
          <p className="text-muted">
            {a.status === 'trialing' && a.trial_ends_at && (trialDays > 0 ? `Faltam ${trialDays} ${trialDays === 1 ? 'dia' : 'dias'} de teste (até ${formatDate(a.trial_ends_at, ctx.org.timezone)}). Seus dados continuam salvos quando você assinar.` : 'Seu teste terminou. Você vê e exporta tudo; assine para voltar a registrar.')}
            {a.status === 'active' && a.current_period_end && `Próxima cobrança em ${formatDate(a.current_period_end, ctx.org.timezone)}.`}
            {a.status === 'past_due' && 'Atualize a forma de pagamento para manter o acesso completo.'}
            {a.status === 'canceled' && 'Conta em modo leitura. Seus dados estão guardados.'}
          </p>
        </div>
        {a.has_customer && <PortalButton action={openPortal} />}
      </CardBody></Card>
      <PlanCards current={a.plan} activeSubscription={a.status === 'active'} />
    </div>
  );
}
