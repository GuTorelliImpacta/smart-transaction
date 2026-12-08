'use client';

import * as React from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PLANS, yearlyPrice, type Interval } from '@/lib/plans';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';
import { startCheckout } from '@/server/actions/billing';

export function PlanCards({ current, activeSubscription }: { current: string; activeSubscription: boolean }) {
  const [interval, setInterval] = React.useState<Interval>('month');
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  return (
    <div className="space-y-4">
      <div role="group" aria-label="Cobrança" className="inline-flex rounded-control bg-surface-2 p-1 text-sm font-medium">
        {(['month', 'year'] as const).map((i) => (
          <button key={i} aria-pressed={interval === i} onClick={() => setInterval(i)} className={cn('touch rounded-[8px] px-4', interval === i ? 'bg-surface shadow-sm' : 'text-muted')}>{i === 'month' ? 'Mensal' : 'Anual · 2 meses grátis'}</button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {Object.values(PLANS).map((p) => (
          <Card key={p.id} className={cn('flex flex-col p-5', current === p.id && 'border-brand-500')}>
            <h3 className="text-xl">{p.name}</h3><p className="text-sm text-muted">{p.audience}</p>
            <p className="num mt-3 font-display text-4xl font-semibold">{formatCurrency(interval === 'month' ? p.month : yearlyPrice(p.month))}<span className="text-base font-normal text-muted">/{interval === 'month' ? 'mês' : 'ano'}</span></p>
            <ul className="my-4 flex-1 space-y-2">{p.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />{f}</li>)}</ul>
            <Button loading={busy === p.id} disabled={current === p.id && activeSubscription}
              onClick={async () => { setBusy(p.id); setError(null); const r = await startCheckout(p.id, interval); if (r && !r.ok) { setError(r.error); setBusy(null); } }}>
              {current === p.id && activeSubscription ? 'Plano atual' : `Assinar ${p.name}`}
            </Button>
          </Card>
        ))}
      </div>
      {error && <p role="alert" className="rounded-control bg-loss-bg px-3 py-2 text-loss">{error}</p>}
    </div>
  );
}

export function PortalButton({ action }: { action: () => Promise<{ ok: boolean; error?: string } | void> }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  return (
    <div>
      <Button variant="outline" loading={busy} onClick={async () => { setBusy(true); const r = await action(); if (r && !r.ok) { setError(r.error ?? 'Erro'); setBusy(false); } }}>Gerenciar cartão, plano e notas</Button>
      {error && <p role="alert" className="mt-2 text-sm text-loss">{error}</p>}
    </div>
  );
}
