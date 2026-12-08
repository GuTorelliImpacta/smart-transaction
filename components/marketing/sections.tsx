'use client';

import * as React from 'react';
import Link from 'next/link';
import { animate, motion, useInView, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { PLANS, yearlyPrice } from '@/lib/plans';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

export function Reveal({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

export function CountUp({ to, suffix = '', className }: { to: number; suffix?: string; className?: string }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [v, setV] = React.useState(reduce ? to : 0);
  React.useEffect(() => {
    if (!inView || reduce) return;
    const c = animate(0, to, { duration: 1.1, ease: [0.22, 1, 0.36, 1], onUpdate: (n) => setV(Math.round(n)) });
    return () => c.stop();
  }, [inView, to, reduce]);
  return <span ref={ref} className={cn('num', className)}>{v}{suffix}</span>;
}

/** Cartão com brilho que segue o cursor (desktop). */
export function Spotlight({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} className={cn('group relative overflow-hidden rounded-card border border-border bg-surface p-6', className)}
      onMouseMove={(e) => { const r = ref.current!.getBoundingClientRect(); ref.current!.style.setProperty('--x', `${e.clientX - r.left}px`); ref.current!.style.setProperty('--y', `${e.clientY - r.top}px`); }}>
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 motion-reduce:hidden"
        style={{ background: 'radial-gradient(320px circle at var(--x) var(--y), rgb(47 91 255 / 0.12), transparent 70%)' }} />
      <div className="relative">{children}</div>
    </div>
  );
}

export function Pricing() {
  const [yearly, setYearly] = React.useState(false);
  return (
    <div>
      <div role="group" aria-label="Cobrança" className="mx-auto mb-8 flex w-fit rounded-control bg-surface-2 p-1 text-sm font-medium">
        {[false, true].map((y) => <button key={String(y)} aria-pressed={yearly === y} onClick={() => setYearly(y)} className={cn('touch rounded-[8px] px-4', yearly === y ? 'bg-surface shadow-sm' : 'text-muted')}>{y ? 'Anual · 2 meses grátis' : 'Mensal'}</button>)}
      </div>
      <div className="mx-auto grid max-w-3xl gap-4 md:grid-cols-2">
        {Object.values(PLANS).map((p, i) => (
          <Reveal key={p.id} delay={i * 0.08}>
            <div className={cn('flex h-full flex-col rounded-card border bg-surface p-6', i === 1 ? 'border-glow' : 'border-border')}>
              <h3 className="text-xl">{p.name}</h3><p className="text-sm text-muted">{p.audience}</p>
              <p className="num mt-4 font-display text-4xl font-semibold">{formatCurrency(yearly ? yearlyPrice(p.month) : p.month)}<span className="text-base font-normal text-muted">/{yearly ? 'ano' : 'mês'}</span></p>
              <ul className="my-5 flex-1 space-y-2">{p.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />{f}</li>)}</ul>
              <Link href="/cadastro" className={buttonVariants({ variant: i === 1 ? 'primary' : 'outline' })}>Testar 14 dias grátis</Link>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
