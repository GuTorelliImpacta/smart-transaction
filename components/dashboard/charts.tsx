'use client';

import * as React from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DailyPoint } from '@/types/domain';

const IN = '#14B8A6';
const OUT = '#6366F1';
const LOSS = '#E11D48';

const money = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v);
const qty = (v: number) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(v);

function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

/** Entradas × saídas × perdas por dia; sempre as mesmas três cores em todas as telas. */
export function FlowChart({ data, days, mode, endDay }: { data: DailyPoint[]; days: number; mode: 'value' | 'qty'; endDay: string }) {
  const rows = React.useMemo(() => {
    const byDay = new Map(data.map((d) => [d.day, d]));
    const out: { day: string; label: string; in: number; out: number; loss: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const dt = new Date(`${endDay}T12:00:00Z`);
      dt.setUTCDate(dt.getUTCDate() - i);
      const key = ymd(dt);
      const d = byDay.get(key);
      const pick = (v: number | null | undefined, q: number | null | undefined) => Number(mode === 'value' ? v ?? 0 : q ?? 0);
      out.push({
        day: key,
        label: `${key.slice(8, 10)}/${key.slice(5, 7)}`,
        in: pick(d?.purchase_value, d?.purchase_qty),
        out: pick(d?.sale_value, d?.sale_qty),
        loss: pick(d?.loss_value, d?.loss_qty),
      });
    }
    return out;
  }, [data, days, mode, endDay]);

  const fmt = mode === 'value' ? money : qty;
  const hasData = rows.some((r) => r.in || r.out || r.loss);
  if (!hasData) return <p className="grid h-[220px] place-items-center text-center text-muted">Sem movimentações neste período. Registre uma entrada ou saída para ver o fluxo.</p>;

  return (
    <div role="img" aria-label="Gráfico de entradas, saídas e perdas por dia" className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <defs>
            {[['in', IN], ['out', OUT], ['loss', LOSS]].map(([k, c]) => (
              <linearGradient key={k} id={`g-${k}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c} stopOpacity={0.35} /><stop offset="100%" stopColor={c} stopOpacity={0} /></linearGradient>
            ))}
          </defs>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
          <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 12 }} tickLine={false} axisLine={false} width={mode === 'value' ? 64 : 40} tickFormatter={(v) => fmt(Number(v))} />
          <Tooltip
            contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--text)' }}
            formatter={(v, name) => [fmt(Number(v)), name === 'in' ? 'Entradas' : name === 'out' ? 'Saídas' : 'Perdas']}
            labelFormatter={(l) => `Dia ${l}`}
          />
          <Area type="monotone" dataKey="in" stroke={IN} strokeWidth={2} fill="url(#g-in)" animationDuration={700} animationEasing="ease-out" />
          <Area type="monotone" dataKey="out" stroke={OUT} strokeWidth={2} fill="url(#g-out)" animationDuration={700} animationEasing="ease-out" />
          <Area type="monotone" dataKey="loss" stroke={LOSS} strokeWidth={2} fill="url(#g-loss)" animationDuration={700} animationEasing="ease-out" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChartLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
      {[['Entradas', IN], ['Saídas', OUT], ['Perdas', LOSS]].map(([n, c]) => (
        <li key={n} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} aria-hidden />{n}</li>
      ))}
    </ul>
  );
}
