import type { Metadata } from 'next';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badges';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page';
import { RestockShare } from '@/components/dashboard/restock-share';
import { formatCurrency, formatQuantity } from '@/lib/format';
import { msg } from '@/lib/messages';
import { getAppContext } from '@/server/queries/context';
import { listRestock } from '@/server/queries/dashboard';

export const metadata: Metadata = { title: 'Repor' };

export default async function RestockPage() {
  const ctx = await getAppContext();
  const items = await listRestock(ctx.org.id);
  const total = items.reduce((s, i) => s + Number(i.suggested_qty) * Number(i.cost_price ?? 0), 0);
  return (
    <div>
      <PageHeader title="Repor agora" description={items.length ? `${msg.alerts(items.length)} Sugestão: mínimo × 2 − saldo atual.` : undefined}
        actions={items.length > 0 && <RestockShare orgName={ctx.org.name} items={items.map((i) => ({ name: i.name, unit: i.unit, qty: Number(i.suggested_qty) }))} />} />
      {items.length === 0 ? <Card><EmptyState>{msg.empty.restock}</EmptyState></Card> : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-border">
            {items.map((p) => (
              <li key={p.id} className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0"><Link href={`/app/produtos/${p.id}`} className="block truncate font-medium hover:underline">{p.name}</Link>
                  <p className="num text-sm text-muted">Saldo {formatQuantity(p.current_stock, p.unit)} · mínimo {formatQuantity(p.min_stock, p.unit)}</p></div>
                <div className="flex shrink-0 flex-col items-end gap-1"><span className="num font-semibold">Comprar {formatQuantity(p.suggested_qty, p.unit)}</span><StatusBadge status={p.status} /></div>
              </li>
            ))}
          </ul>
          {ctx.isAdmin && <p className="border-t border-border bg-surface-2/50 px-4 py-3 text-sm text-muted">Investimento estimado (a custo): <strong className="num text-text">{formatCurrency(total)}</strong></p>}
        </Card>
      )}
    </div>
  );
}
