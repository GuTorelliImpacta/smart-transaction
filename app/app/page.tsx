import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, ArrowUpFromLine, CircleDashed, Wallet } from 'lucide-react';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badges';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page';
import { Checklist, type Step } from '@/components/dashboard/checklist';
import { ChartLegend, FlowChart } from '@/components/dashboard/charts';
import { KpiCard } from '@/components/dashboard/kpi-card';
import { formatCurrency, formatQuantity } from '@/lib/format';
import { msg } from '@/lib/messages';
import { createClient } from '@/lib/supabase/server';
import { cn } from '@/lib/utils';
import { getAppContext } from '@/server/queries/context';
import { getDashboard } from '@/server/queries/dashboard';
import { getTeam } from '@/server/queries/team';

export const metadata: Metadata = { title: 'Início' };

const RANGES = [7, 30, 90] as const;

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const ctx = await getAppContext();
  const sp = await searchParams;
  const days = (RANGES.find((r) => String(r) === sp.dias) ?? 30) as 7 | 30 | 90;
  const { kpis, daily, top, restock } = await getDashboard(ctx.org.id, days);
  const supabase = await createClient();

  const [{ count: purchases }, team] = await Promise.all([
    supabase.from('v_movements').select('id', { count: 'exact', head: true }).eq('organization_id', ctx.org.id).eq('type', 'purchase'),
    ctx.isAdmin ? getTeam(ctx.org.id) : Promise.resolve(null),
  ]);

  const steps: Step[] = [
    { id: 'product', label: 'Cadastre o primeiro produto (ou importe uma planilha)', done: (kpis?.products_count ?? 0) > 0, href: '/app/produtos/novo' },
    { id: 'entry', label: 'Registre a primeira entrada de estoque', done: (purchases ?? 0) > 0, action: 'move' },
    { id: 'invite', label: 'Convide alguém da equipe', done: team ? team.members.length > 1 || team.invitations.length > 0 : true, href: '/app/equipe' },
    { id: 'install', label: 'Instale o app no celular', done: false, action: 'install' },
  ];

  const isAdmin = ctx.isAdmin;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: ctx.org.timezone }).format(new Date());
  const alerts = (kpis?.low_count ?? 0) + (kpis?.zero_count ?? 0);
  const lossTotal = Number(kpis?.loss_month_value ?? 0);
  const maxTop = Math.max(...top.map((t) => Number(t.qty_sold)), 1);

  return (
    <div className="space-y-5">
      <PageHeader title={`Olá${ctx.profile.full_name ? `, ${ctx.profile.full_name.split(' ')[0]}` : ''}`}
        description={alerts > 0 ? <span className="inline-flex items-center gap-1.5">{msg.alerts(alerts)} <Link href="/app/repor" className="font-semibold text-link hover:underline">Ver lista de compras</Link></span> : 'Seu estoque está em dia.'} />

      <Checklist steps={steps} canInvite={isAdmin} />

      <section aria-label="Resumo" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {isAdmin ? (
          <KpiCard id="stock-value" label="Valor em estoque (a custo)" value={Number(kpis?.stock_value ?? 0)} format="currency" icon={<Wallet className="h-4 w-4" aria-hidden />} hint={`${kpis?.products_count ?? 0} produtos ativos`} />
        ) : (
          <KpiCard id="products" label="Produtos ativos" value={Number(kpis?.products_count ?? 0)} format="int" />
        )}
        <KpiCard id="low" label="Abaixo do mínimo" value={Number(kpis?.low_count ?? 0)} format="int" tone={(kpis?.low_count ?? 0) > 0 ? 'low' : 'default'} icon={<AlertTriangle className="h-4 w-4 text-low" aria-hidden />} hint="Baixo: no mínimo ou menos" />
        <KpiCard id="zero" label="Zerados" value={Number(kpis?.zero_count ?? 0)} format="int" tone={(kpis?.zero_count ?? 0) > 0 ? 'zero' : 'default'} icon={<CircleDashed className="h-4 w-4 text-zero" aria-hidden />} hint="Sem nada na prateleira" />
        <KpiCard id="sales" label="Saídas de hoje" value={Number(kpis?.sales_today_qty ?? 0)} format="qty" spark={kpis?.sparkline_sales} icon={<ArrowUpFromLine className="h-4 w-4 text-out" aria-hidden />}
          hint={formatCurrency(kpis?.sales_today_value ?? 0)} />
      </section>

      <Card>
        <CardHeader>
          <div><CardTitle>Entradas × saídas {isAdmin ? 'em valor' : 'em quantidade'}</CardTitle><div className="mt-1"><ChartLegend /></div></div>
          <div role="group" aria-label="Período" className="flex rounded-control bg-surface-2 p-0.5 text-sm">
            {RANGES.map((r) => (
              <Link key={r} href={`/app?dias=${r}`} aria-current={r === days ? 'true' : undefined} scroll={false}
                className={cn('touch grid place-items-center rounded-[8px] px-3 font-medium', r === days ? 'bg-surface shadow-sm' : 'text-muted')}>{r}d</Link>
            ))}
          </div>
        </CardHeader>
        <CardBody><FlowChart data={daily} days={days} mode={isAdmin ? 'value' : 'qty'} endDay={today} /></CardBody>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Repor agora</CardTitle><Link href="/app/repor" className="text-sm font-semibold text-link hover:underline">Ver tudo</Link></CardHeader>
          <CardBody className="pt-2">
            {restock.length === 0 ? <p className="py-6 text-center text-muted">{msg.empty.restock}</p> : (
              <ul className="divide-y divide-border">
                {restock.map((p) => (
                  <li key={p.id} className="flex min-h-[52px] items-center justify-between gap-3 py-2">
                    <div className="min-w-0"><Link href={`/app/produtos/${p.id}`} className="block truncate font-medium hover:underline">{p.name}</Link>
                      <p className="num text-sm text-muted">{formatQuantity(p.current_stock, p.unit)} · mín. {formatQuantity(p.min_stock)}</p></div>
                    <div className="flex shrink-0 items-center gap-2"><span className="num text-sm">+{formatQuantity(p.suggested_qty, p.unit)}</span><StatusBadge status={p.status} /></div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader><CardTitle>Mais saídas em 30 dias</CardTitle></CardHeader>
          <CardBody className="pt-3">
            {top.length === 0 ? <p className="py-6 text-center text-muted">Quando você registrar saídas, os campeões de venda aparecem aqui.</p> : (
              <ol className="space-y-2.5">
                {top.map((t, i) => (
                  <li key={t.product_id}>
                    <div className="flex items-baseline justify-between gap-3 text-sm"><span className="truncate"><span className="num mr-2 text-muted">{i + 1}.</span>{t.name}</span><span className="num shrink-0 font-medium">{formatQuantity(t.qty_sold, t.unit)}</span></div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-out" style={{ width: `${(Number(t.qty_sold) / maxTop) * 100}%` }} /></div>
                  </li>
                ))}
              </ol>
            )}
          </CardBody>
        </Card>
      </div>

      {isAdmin && (
        <Card>
          <CardHeader><CardTitle>Perdas do mês</CardTitle><p className="num font-display text-xl font-semibold text-loss">{formatCurrency(lossTotal)}</p></CardHeader>
          <CardBody className="pt-3">
            {!kpis?.loss_by_reason?.length ? <p className="text-muted">Nenhuma perda registrada neste mês. Boa!</p> : (
              <ul className="space-y-2.5">
                {kpis.loss_by_reason.map((r) => (
                  <li key={r.reason}>
                    <div className="flex justify-between text-sm"><span className="capitalize">{r.reason}</span><span className="num font-medium">{formatCurrency(r.value)}</span></div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-loss" style={{ width: `${lossTotal ? (Number(r.value) / lossTotal) * 100 : 0}%` }} /></div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      )}
      {(kpis?.products_count ?? 0) === 0 && <Card><EmptyState action={<Link href="/app/produtos/novo" className="font-semibold text-link hover:underline">Cadastrar primeiro produto</Link>}>{msg.empty.products}</EmptyState></Card>}
    </div>
  );
}
