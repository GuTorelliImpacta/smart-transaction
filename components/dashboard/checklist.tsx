'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Circle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useMovementSheet } from '@/components/movements/movement-provider';

export interface Step { id: string; label: string; done: boolean; href?: string; action?: 'move' | 'install' }

function Confetti() {
  const colors = ['#2F5BFF', '#8B5CF6', '#22D3EE'];
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[80] overflow-hidden">
      {Array.from({ length: 28 }).map((_, i) => (
        <motion.span key={i} className="absolute top-0 h-2 w-2 rounded-sm"
          style={{ left: `${(i * 37) % 100}%`, background: colors[i % 3] }}
          initial={{ y: -20, opacity: 1, rotate: 0 }}
          animate={{ y: '100vh', opacity: 0, rotate: 360 + i * 20 }}
          transition={{ duration: 1.6 + (i % 5) * 0.2, delay: (i % 7) * 0.05, ease: 'easeIn' }} />
      ))}
    </div>
  );
}

/** Checklist de primeiros passos. Ao completar, a barra fecha em gradiente e chovem partículas (uma vez). */
export function Checklist({ steps, canInvite }: { steps: Step[]; canInvite: boolean }) {
  const { open } = useMovementSheet();
  const [installed, setInstalled] = React.useState(false);
  const [celebrate, setCelebrate] = React.useState(false);
  const [hidden, setHidden] = React.useState(true);
  const deferred = React.useRef<Event & { prompt?: () => Promise<void> } | null>(null);

  React.useEffect(() => {
    setInstalled(window.matchMedia('(display-mode: standalone)').matches || localStorage.getItem('st-installed') === '1');
    setHidden(localStorage.getItem('st-checklist-done') === '1');
    const onPrompt = (e: Event) => { e.preventDefault(); deferred.current = e as never; };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const all = steps.filter((s) => canInvite || s.id !== 'invite').map((s) => (s.id === 'install' ? { ...s, done: installed } : s));
  const doneCount = all.filter((s) => s.done).length;
  const complete = doneCount === all.length;

  React.useEffect(() => {
    if (complete && !hidden && localStorage.getItem('st-checklist-done') !== '1') {
      localStorage.setItem('st-checklist-done', '1');
      setCelebrate(true);
      setTimeout(() => { setCelebrate(false); setHidden(true); }, 3200);
    }
  }, [complete, hidden]);

  if (hidden && !celebrate) return null;

  async function install() {
    const d = deferred.current;
    if (d?.prompt) { await d.prompt(); localStorage.setItem('st-installed', '1'); setInstalled(true); }
    else alert('No celular: abra o menu do navegador e toque em "Adicionar à tela inicial". No iPhone: Compartilhar → Adicionar à Tela de Início.');
  }

  return (
    <Card className="border-glow p-4 md:p-5">
      {celebrate && <Confetti />}
      <div className="flex items-center justify-between gap-3">
        <div><h2 className="text-lg">Primeiros passos</h2><p className="text-sm text-muted">{complete ? 'Tudo pronto! Seu estoque está no controle.' : `${doneCount} de ${all.length} concluídos`}</p></div>
        <div className="h-2 w-28 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={all.length} aria-valuenow={doneCount} aria-label="Progresso do onboarding">
          <motion.div className="h-full rounded-full bg-signature" initial={false} animate={{ width: `${(doneCount / all.length) * 100}%` }} transition={{ duration: 0.5 }} />
        </div>
      </div>
      <ul className="mt-3 divide-y divide-border">
        <AnimatePresence initial={false}>
          {all.map((s) => (
            <li key={s.id} className="flex min-h-[48px] items-center gap-3 py-2">
              {s.done ? <Check className="h-5 w-5 shrink-0 text-ok" aria-label="Feito" /> : <Circle className="h-5 w-5 shrink-0 text-muted" aria-label="Pendente" />}
              <span className={s.done ? 'flex-1 text-muted line-through' : 'flex-1'}>{s.label}</span>
              {!s.done && s.href && <Link href={s.href} className="touch grid place-items-center px-2 text-sm font-semibold text-link">Começar</Link>}
              {!s.done && s.action === 'move' && <Button size="sm" variant="outline" onClick={() => open({ type: 'purchase' })}>Registrar</Button>}
              {!s.done && s.action === 'install' && <Button size="sm" variant="outline" onClick={install}>Instalar</Button>}
            </li>
          ))}
        </AnimatePresence>
      </ul>
    </Card>
  );
}
