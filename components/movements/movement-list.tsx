'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createColumnHelper, flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { motion } from 'motion/react';
import { Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { TypeBadge } from '@/components/ui/badges';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { formatCurrency, formatDateTime, formatQuantity } from '@/lib/format';
import { msg } from '@/lib/messages';
import { cn } from '@/lib/utils';
import { reverseMovement } from '@/server/actions/movements';
import type { MovementRow } from '@/types/domain';

const col = createColumnHelper<MovementRow>();

function signed(r: MovementRow) {
  return `${r.direction > 0 ? '+' : '−'}${formatQuantity(r.quantity, r.product_unit)}`;
}

function ReverseSheet({ row, onClose }: { row: MovementRow | null; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const [reason, setReason] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const key = React.useRef(crypto.randomUUID());
  React.useEffect(() => { setReason(''); setError(null); key.current = crypto.randomUUID(); }, [row?.id]);
  return (
    <Sheet open={!!row} onClose={onClose} title="Estornar movimentação">
      {row && (
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault(); setBusy(true); setError(null);
          const r = await reverseMovement({ movement_id: row.id, reason, idempotency_key: key.current });
          setBusy(false);
          if (!r.ok) return setError(r.error);
          toast({ title: `Estornado. ${row.product_name} agora tem ${formatQuantity(r.data.balance_after, row.product_unit)}.` });
          onClose(); router.refresh();
        }}>
          <p className="text-muted">Vamos desfazer <strong className="text-text">{TypeLabel(row)} de {signed(row)} de {row.product_name}</strong>. O lançamento original fica no histórico, riscado.</p>
          <div>
            <label htmlFor="rv-reason" className="mb-1.5 block text-sm font-medium">Motivo do estorno</label>
            <Textarea id="rv-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: lancei no produto errado" autoFocus />
          </div>
          {error && <p role="alert" className="rounded-control bg-loss-bg px-3 py-2 text-sm text-loss">{error}</p>}
          <Button type="submit" className="w-full" loading={busy} disabled={reason.trim().length < 2}><Undo2 className="h-4 w-4" aria-hidden />Estornar</Button>
        </form>
      )}
    </Sheet>
  );
}
const TypeLabel = (r: MovementRow) => ({ purchase: 'a entrada', sale: 'a saída', loss: 'a perda', adjustment: 'o ajuste', reversal: 'o estorno' })[r.type];

function SwipeRow({ row, tz, canReverse, hideProduct, onReverse }: { row: MovementRow; tz: string; canReverse: boolean; hideProduct?: boolean; onReverse: (r: MovementRow) => void }) {
  const reversible = canReverse && !row.is_reversed && row.type !== 'reversal';
  return (
    <li className="relative overflow-hidden rounded-card">
      {reversible && <div className="absolute inset-y-0 right-0 flex w-24 items-center justify-center bg-loss text-sm font-semibold text-white" aria-hidden>Estornar</div>}
      <motion.div drag={reversible ? 'x' : false} dragConstraints={{ left: -96, right: 0 }} dragElastic={0.05}
        onDragEnd={(_, i) => { if (i.offset.x < -64) onReverse(row); }}
        className={cn('relative flex items-center gap-3 border border-border bg-surface p-3', row.is_reversed && 'opacity-60')}>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><TypeBadge type={row.type} />
            {!hideProduct && <Link href={`/app/produtos/${row.product_id}`} className={cn('truncate font-medium hover:underline', row.is_reversed && 'line-through')}>{row.product_name}</Link>}</div>
          <p className="mt-1 text-sm text-muted">{formatDateTime(row.occurred_at, tz)}{row.created_by_name ? ` · ${row.created_by_name}` : ''}{row.reason ? ` · ${row.reason}` : ''}</p>
          {row.is_reversed && <p className="text-sm text-muted">Estornada.</p>}
        </div>
        <div className="shrink-0 text-right">
          <p className={cn('num font-semibold', row.is_reversed && 'line-through')}>{signed(row)}</p>
          <p className="num text-sm text-muted">saldo {formatQuantity(row.balance_after, row.product_unit)}</p>
        </div>
      </motion.div>
    </li>
  );
}

export function MovementList({ rows, tz, canReverse, hideProduct }: { rows: MovementRow[]; tz: string; canReverse: boolean; hideProduct?: boolean }) {
  const [target, setTarget] = React.useState<MovementRow | null>(null);
  const columns = React.useMemo(() => [
    col.accessor('occurred_at', { header: 'Data', cell: (c) => <span className="num whitespace-nowrap">{formatDateTime(c.getValue(), tz)}</span> }),
    col.accessor('type', { header: 'Tipo', cell: (c) => <TypeBadge type={c.getValue()} /> }),
    ...(hideProduct ? [] : [col.accessor('product_name', { header: 'Produto', cell: (c) => (
      <Link href={`/app/produtos/${c.row.original.product_id}`} className={cn('font-medium hover:underline', c.row.original.is_reversed && 'line-through opacity-60')}>{c.getValue()}</Link>) })]),
    col.display({ id: 'qty', header: 'Quantidade', meta: { align: 'right' }, cell: (c) => <span className={cn('num font-medium', c.row.original.is_reversed && 'line-through opacity-60')}>{signed(c.row.original)}</span> }),
    col.accessor('total_value', { header: 'Valor', meta: { align: 'right' }, cell: (c) => <span className="num">{c.getValue() === null ? '—' : formatCurrency(c.getValue())}</span> }),
    col.accessor('balance_after', { header: 'Saldo após', meta: { align: 'right' }, cell: (c) => <span className="num text-muted">{formatQuantity(c.getValue(), c.row.original.product_unit)}</span> }),
    col.display({ id: 'who', header: 'Quem / motivo', cell: (c) => <span className="text-sm text-muted">{[c.row.original.created_by_name, c.row.original.reason].filter(Boolean).join(' · ')}{c.row.original.is_reversed ? ' · estornada' : ''}</span> }),
    col.display({ id: 'actions', header: '', cell: (c) => canReverse && !c.row.original.is_reversed && c.row.original.type !== 'reversal'
      ? <Button size="sm" variant="ghost" onClick={() => setTarget(c.row.original)}>Estornar</Button> : null }),
  ], [tz, canReverse, hideProduct]);

  const table = useReactTable({ data: rows, columns, getCoreRowModel: getCoreRowModel(), getRowId: (r) => r.id });
  if (rows.length === 0) return <EmptyState>{msg.empty.movements}</EmptyState>;

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-[15px]">
          <thead className="border-b border-border text-sm text-muted">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>{hg.headers.map((h) => <th key={h.id} className={cn('px-3 py-2.5 font-medium', (h.column.columnDef.meta as { align?: string } | undefined)?.align === 'right' && 'text-right')}>{flexRender(h.column.columnDef.header, h.getContext())}</th>)}</tr>
            ))}
          </thead>
          <tbody className="divide-y divide-border">
            {table.getRowModel().rows.map((r) => (
              <tr key={r.id} className="hover:bg-surface-2/50">
                {r.getVisibleCells().map((c) => <td key={c.id} className={cn('px-3 py-2.5', (c.column.columnDef.meta as { align?: string } | undefined)?.align === 'right' && 'text-right')}>{flexRender(c.column.columnDef.cell, c.getContext())}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-2 md:hidden">
        {rows.map((r) => <SwipeRow key={r.id} row={r} tz={tz} canReverse={canReverse} hideProduct={hideProduct} onReverse={setTarget} />)}
      </ul>
      <ReverseSheet row={target} onClose={() => setTarget(null)} />
    </>
  );
}
