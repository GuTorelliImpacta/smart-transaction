'use client';

import * as React from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** Conta de 0 ao valor em 600 ms, só na primeira carga do dia (localStorage). */
function useCountUp(target: number, id: string) {
  const reduce = useReducedMotion();
  const [v, setV] = React.useState(target);
  React.useEffect(() => {
    const key = `st-countup-${id}`;
    const today = new Date().toDateString();
    if (reduce || localStorage.getItem(key) === today) return setV(target);
    localStorage.setItem(key, today);
    const c = animate(0, target, { duration: 0.6, ease: [0.22, 1, 0.36, 1], onUpdate: setV });
    return () => c.stop();
  }, [target, id, reduce]);
  return v;
}

function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return null;
  const max = Math.max(...data, 1);
  const pts = data.map((d, i) => `${(i / (data.length - 1)) * 100},${28 - (d / max) * 24}`).join(' ');
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 w-full opacity-25" aria-hidden>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function KpiCard({
  id, label, value, format, hint, tone = 'default', spark, sparkColor = '#6366F1', icon,
}: {
  id: string; label: string; value: number; format: 'currency' | 'int' | 'qty'; hint?: React.ReactNode;
  tone?: 'default' | 'low' | 'zero'; spark?: number[]; sparkColor?: string; icon?: React.ReactNode;
}) {
  const v = useCountUp(value, id);
  const text =
    format === 'currency'
      ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v)
      : new Intl.NumberFormat('pt-BR', { maximumFractionDigits: format === 'int' ? 0 : 1 }).format(v);
  return (
    <Card className="relative overflow-hidden p-4 md:p-5">
      {spark && <Sparkline data={spark} color={sparkColor} />}
      <div className="relative">
        <div className="flex items-center justify-between gap-2 text-sm text-muted"><span>{label}</span>{icon}</div>
        <p className={cn('num mt-1 font-display text-3xl font-semibold tracking-tight md:text-[34px]', tone === 'low' && 'text-low', tone === 'zero' && 'text-zero')}>{text}</p>
        {hint && <div className="mt-1 text-sm text-muted">{hint}</div>}
      </div>
    </Card>
  );
}
