'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion, useScroll, useTransform } from 'motion/react';
import { ArrowDownToLine, ArrowUpFromLine, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/ui/logo';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Partículas que entram pela esquerda (entradas) e saem pela direita (saídas), convergindo no mockup. */
function Flow() {
  const left = Array.from({ length: 9 }, (_, i) => ({ y: 8 + i * 10, d: `path('M -40 ${40 + i * 55} C 200 ${40 + i * 55}, 260 330, 520 330')`, delay: i * 0.7 }));
  const right = Array.from({ length: 9 }, (_, i) => ({ y: 8 + i * 10, d: `path('M 520 330 C 780 330, 840 ${40 + i * 55}, 1080 ${40 + i * 55}')`, delay: i * 0.6 + 0.3 }));
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 hidden overflow-hidden motion-reduce:hidden md:block">
      <div className="absolute left-1/2 top-[30%] h-[660px] w-[1040px] -translate-x-1/2 [transform-origin:center]">
        <svg viewBox="0 0 1040 660" className="absolute inset-0 h-full w-full opacity-40">
          {left.map((l, i) => <path key={`l${i}`} d={l.d.slice(6, -2)} stroke="url(#fl)" fill="none" strokeWidth="1" />)}
          {right.map((r, i) => <path key={`r${i}`} d={r.d.slice(6, -2)} stroke="url(#fr)" fill="none" strokeWidth="1" />)}
          <defs>
            <linearGradient id="fl" x1="0" x2="1"><stop stopColor="#14B8A6" stopOpacity="0" /><stop offset="1" stopColor="#14B8A6" /></linearGradient>
            <linearGradient id="fr" x1="0" x2="1"><stop stopColor="#6366F1" /><stop offset="1" stopColor="#6366F1" stopOpacity="0" /></linearGradient>
          </defs>
        </svg>
        {left.map((l, i) => <span key={`pl${i}`} className="absolute left-0 top-0 h-1.5 w-1.5 rounded-full bg-[#2DD4BF] shadow-[0_0_12px_#2DD4BF] [animation:flow_7s_linear_infinite]" style={{ offsetPath: l.d, animationDelay: `${l.delay}s` } as React.CSSProperties} />)}
        {right.map((r, i) => <span key={`pr${i}`} className="absolute left-0 top-0 h-1.5 w-1.5 rounded-full bg-[#818CF8] shadow-[0_0_12px_#818CF8] [animation:flow_7s_linear_infinite]" style={{ offsetPath: r.d, animationDelay: `${r.delay}s` } as React.CSSProperties} />)}
      </div>
    </div>
  );
}

function Mockup() {
  const ref = React.useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 90%', 'start 30%'] });
  const y1 = useTransform(scrollYProgress, [0, 1], [60, 0]);
  const y2 = useTransform(scrollYProgress, [0, 1], [110, 0]);
  const y3 = useTransform(scrollYProgress, [0, 1], [160, 0]);
  const o = useTransform(scrollYProgress, [0, 0.6], [0, 1]);
  return (
    <div ref={ref} className="relative mx-auto mt-14 w-full max-w-4xl [perspective:1400px]">
      <motion.div style={{ opacity: o, y: y1 }} className="rounded-[20px] border border-white/10 bg-[#111A36] p-4 shadow-[0_40px_120px_-30px_rgb(47_91_255/0.55)] md:p-6">
        <div className="mb-4 flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-white/20" /><span className="h-2.5 w-2.5 rounded-full bg-white/20" /><span className="h-2.5 w-2.5 rounded-full bg-white/20" /></div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[['Valor em estoque', 'R$ 48.230'], ['Abaixo do mínimo', '5'], ['Zerados', '2'], ['Saídas de hoje', '37']].map(([l, v], i) => (
            <motion.div key={l} style={{ y: i % 2 ? y2 : y1 }} className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left">
              <p className="text-xs text-white/50">{l}</p><p className="num mt-1 font-display text-xl font-semibold text-white md:text-2xl">{v}</p>
            </motion.div>
          ))}
        </div>
        <motion.div style={{ y: y2 }} className="mt-3 grid gap-3 md:grid-cols-[1.6fr_1fr]">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"><p className="mb-3 text-left text-xs text-white/50">Entradas × saídas · 30 dias</p>
            <svg viewBox="0 0 300 80" className="h-24 w-full" preserveAspectRatio="none"><path d="M0 60 C30 40 50 55 80 35 S130 50 160 30 S220 45 300 15" fill="none" stroke="#14B8A6" strokeWidth="2.5" /><path d="M0 70 C40 60 70 66 100 50 S160 60 200 42 S260 50 300 38" fill="none" stroke="#6366F1" strokeWidth="2.5" /></svg></div>
          <motion.div style={{ y: y3 }} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left"><p className="mb-2 text-xs text-white/50">Repor agora</p>
            {['Coca-Cola 2L', 'Mussarela', 'Carvão 3kg'].map((n, i) => <div key={n} className="flex items-center justify-between border-t border-white/10 py-1.5 text-sm text-white/85 first:border-0"><span>{n}</span><span className={i ? 'text-amber-300' : 'text-rose-300'}>{i ? 'Baixo' : 'Zerado'}</span></div>)}</motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
}

export function Hero() {
  return (
    <header className="relative isolate overflow-hidden bg-brand-900 text-white">
      <div aria-hidden className="absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-signature opacity-25 blur-[120px]" />
      <Flow />
      <nav aria-label="Principal" className="relative mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Logo light />
        <div className="flex items-center gap-1 text-sm">
          <a href="#planos" className="touch hidden items-center px-3 text-white/70 hover:text-white sm:inline-flex">Planos</a>
          <a href="#duvidas" className="touch hidden items-center px-3 text-white/70 hover:text-white sm:inline-flex">Dúvidas</a>
          <Link href="/login" className="touch inline-flex items-center px-3 font-medium text-white/90 hover:text-white">Entrar</Link>
        </div>
      </nav>
      <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-14 text-center md:pt-20">
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm text-white/80">
          <span className="flex items-center gap-1"><ArrowDownToLine className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden /><ArrowUpFromLine className="h-3.5 w-3.5 text-[#818CF8]" aria-hidden /></span>Controle de estoque para pequenos comércios
        </motion.p>
        <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="mx-auto mt-6 max-w-3xl text-[40px] font-bold leading-[1.05] tracking-[-0.035em] text-white md:text-6xl">
          Seu estoque no controle, <span className="text-signature">em tempo real.</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="mx-auto mt-5 max-w-2xl text-lg text-white/70">
          Cadastre seus produtos, registre entradas e saídas pelo celular e saiba na hora o que repor e quanto dinheiro está parado no estoque.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="mt-8 flex flex-col items-center gap-3">
          <Link href="/cadastro" className={cn(buttonVariants({ variant: 'gradient', size: 'lg' }), 'px-8 text-base')}>Testar 14 dias grátis</Link>
          <p className="flex items-center gap-1.5 text-sm text-white/55"><ShieldCheck className="h-4 w-4" aria-hidden />Sem cartão. Pronto em 5 minutos.</p>
        </motion.div>
        <Mockup />
      </div>
    </header>
  );
}
