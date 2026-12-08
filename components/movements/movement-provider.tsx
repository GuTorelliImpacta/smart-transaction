'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import type { MovementType } from '@/types/domain';

export interface OpenOptions {
  type?: Exclude<MovementType, 'reversal'>;
  product?: { id: string; name: string };
}

const Ctx = React.createContext<{ open: (o?: OpenOptions) => void } | null>(null);
const MovementSheet = dynamic(() => import('./movement-sheet').then((m) => m.MovementSheet), { ssr: false });

export function useMovementSheet() {
  const v = React.useContext(Ctx);
  if (!v) throw new Error('useMovementSheet fora do MovementProvider');
  return v;
}

export function MovementProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<{ open: boolean; opts: OpenOptions; mounted: boolean }>({ open: false, opts: {}, mounted: false });
  const open = React.useCallback((o: OpenOptions = {}) => setState({ open: true, opts: o, mounted: true }), []);

  // atalho global: N abre a folha (fora de campos de texto)
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key.toLowerCase() === 'n' && !e.metaKey && !e.ctrlKey && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        open();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <Ctx.Provider value={{ open }}>
      {children}
      {state.mounted && <MovementSheet open={state.open} initial={state.opts} onClose={() => setState((s) => ({ ...s, open: false }))} />}
    </Ctx.Provider>
  );
}
