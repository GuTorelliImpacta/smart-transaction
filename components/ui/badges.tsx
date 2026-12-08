import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, CheckCircle2, Circle, Clock, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { MovementType, StockStatusValue } from '@/types/domain';
import { cn } from '@/lib/utils';

const pill = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap';

export const STATUS_META = {
  ok: { label: 'OK', icon: CheckCircle2, cls: 'bg-ok-bg text-ok' },
  low: { label: 'Baixo', icon: Clock, cls: 'bg-low-bg text-low' },
  zero: { label: 'Zerado', icon: Circle, cls: 'bg-zero-bg text-zero' },
} as const;

export function StatusBadge({ status, className }: { status: StockStatusValue; className?: string }) {
  const m = STATUS_META[status];
  return (
    <span className={cn(pill, m.cls, 'transition-colors duration-300', className)}>
      <m.icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
      {m.label}
    </span>
  );
}

export const TYPE_META: Record<MovementType, { label: string; icon: typeof ArrowDownToLine; cls: string; color: string }> = {
  purchase: { label: 'Entrada', icon: ArrowDownToLine, cls: 'bg-in-bg text-in', color: '#14B8A6' },
  sale: { label: 'Saída', icon: ArrowUpFromLine, cls: 'bg-out-bg text-out', color: '#6366F1' },
  loss: { label: 'Perda', icon: AlertTriangle, cls: 'bg-loss-bg text-loss', color: '#E11D48' },
  adjustment: { label: 'Ajuste', icon: SlidersHorizontal, cls: 'bg-surface-2 text-muted', color: '#9AA6C7' },
  reversal: { label: 'Estorno', icon: RotateCcw, cls: 'bg-surface-2 text-muted', color: '#9AA6C7' },
};

export function TypeBadge({ type, className }: { type: MovementType; className?: string }) {
  const m = TYPE_META[type];
  return (
    <span className={cn(pill, m.cls, className)}>
      <m.icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
      {m.label}
    </span>
  );
}
