'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ToastInput {
  title: string;
  description?: string;
  kind?: 'success' | 'error' | 'info';
  /** ação opcional (ex.: Desfazer) — mostra barra de tempo que encolhe */
  action?: { label: string; onClick: () => void };
  duration?: number;
}
interface ToastItem extends ToastInput { id: number }

const ToastCtx = React.createContext<{ toast: (t: ToastInput) => void } | null>(null);

export function useToast() {
  const ctx = React.useContext(ToastCtx);
  if (!ctx) throw new Error('useToast fora do ToastProvider');
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);
  const counter = React.useRef(0);

  const dismiss = React.useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), []);
  const toast = React.useCallback(
    (t: ToastInput) => {
      const id = ++counter.current;
      const duration = t.duration ?? (t.action ? 5000 : t.kind === 'error' ? 7000 : 3500);
      setItems((l) => [...l.slice(-2), { ...t, id, duration }]);
      setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );

  return (
    <ToastCtx.Provider value={{ toast }}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[100] flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:px-6"
        aria-live="polite"
      >
        <AnimatePresence>
          {items.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              role={t.kind === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-card border border-border bg-surface p-3.5 pr-4 shadow-[var(--shadow-card)]"
            >
              <div className="flex items-start gap-3">
                {t.kind === 'error' ? (
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-loss" aria-hidden />
                ) : t.kind === 'info' ? (
                  <Info className="mt-0.5 h-5 w-5 shrink-0 text-link" aria-hidden />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-in" aria-hidden />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-snug">{t.title}</p>
                  {t.description && <p className="mt-0.5 text-sm text-muted">{t.description}</p>}
                </div>
                {t.action && (
                  <button
                    className="touch -my-2 rounded-control px-2 text-sm font-semibold text-link hover:bg-surface-2"
                    onClick={() => {
                      t.action!.onClick();
                      dismiss(t.id);
                    }}
                  >
                    {t.action.label}
                  </button>
                )}
              </div>
              {t.action && (
                <motion.div
                  className={cn('absolute bottom-0 left-0 h-0.5 origin-left bg-signature')}
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: (t.duration ?? 5000) / 1000, ease: 'linear' }}
                  style={{ width: '100%' }}
                />
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}
