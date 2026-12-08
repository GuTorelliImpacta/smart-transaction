import type { Metadata } from 'next';
import { Download } from 'lucide-react';
import { Card, CardBody } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page';
import { Pagination } from '@/components/ui/pagination';
import { HistoryFilters } from '@/components/movements/history-filters';
import { MovementList } from '@/components/movements/movement-list';
import { formatCurrency, formatQuantity } from '@/lib/format';
import { getAppContext } from '@/server/queries/context';
import { listMovements, movementTotals, type MovementFilters } from '@/server/queries/movements';
import { listCategories } from '@/server/queries/products';
import { getTeam } from '@/server/queries/team';

export const metadata: Metadata = { title: 'Histórico' };

export default async function MovementsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await getAppContext();
  const sp = await searchParams;
  const f: MovementFilters = { from: sp.from, to: sp.to, type: sp.type, product: sp.product, category: sp.category, user: sp.user, page: Number(sp.page) || 1 };
  const [{ rows, total, page, pageSize }, totals, categories, team] = await Promise.all([
    listMovements(ctx.org.id, ctx.org.timezone, f),
    movementTotals(ctx.org.id, ctx.org.timezone, f),
    listCategories(ctx.org.id),
    ctx.isAdmin ? getTeam(ctx.org.id) : Promise.resolve(null),
  ]);
  const exportQs = new URLSearchParams(Object.entries({ from: sp.from, to: sp.to, type: sp.type, product: sp.product, category: sp.category, user: sp.user }).filter(([, v]) => v) as [string, string][]).toString();

  const box = (label: string, t: { qty: number; value: number }, color: string) => (
    <Card className="p-4"><p className="flex items-center gap-2 text-sm text-muted"><span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} aria-hidden />{label}</p>
      <p className="num mt-1 font-display text-2xl font-semibold">{formatQuantity(t.qty)}</p>
      <p className="num text-sm text-muted">{ctx.isAdmin || label === 'Saídas' ? formatCurrency(t.value) : '—'}</p></Card>
  );

  return (
    <div>
      <PageHeader title="Histórico" description="Todo lançamento fica registrado. Para corrigir, use o estorno."
        actions={<a href={`/api/export/movements${exportQs ? `?${exportQs}` : ''}`} className={buttonVariants({ variant: 'outline' })}><Download className="h-4 w-4" aria-hidden />Exportar CSV</a>} />
      <HistoryFilters categories={categories} users={team?.members.map((m) => ({ id: m.user_id, name: m.full_name ?? m.email ?? 'Sem nome' })) ?? []} />
      <section aria-label="Totais do filtro" className="mb-4 grid grid-cols-3 gap-3">
        {box('Entradas', totals.purchase, '#14B8A6')}{box('Saídas', totals.sale, '#6366F1')}{box('Perdas', totals.loss, '#E11D48')}
      </section>
      <Card><CardBody className="p-2 md:p-3"><MovementList rows={rows} tz={ctx.org.timezone} canReverse={ctx.isAdmin} /></CardBody></Card>
      <Pagination page={page} pageSize={pageSize} total={total} base="/app/movimentacoes" params={{ from: sp.from, to: sp.to, type: sp.type, product: sp.product, category: sp.category, user: sp.user }} />
    </div>
  );
}
