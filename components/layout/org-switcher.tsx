'use client';

import * as React from 'react';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { switchOrganization } from '@/server/actions/organization';

export function OrgSwitcher({ current, organizations }: { current: string; organizations: { id: string; name: string; role: string }[] }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const active = organizations.find((o) => o.id === current);

  React.useEffect(() => {
    const onClick = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onClick); document.removeEventListener('keydown', onKey); };
  }, []);

  return (
    <div ref={ref} className="relative min-w-0">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}
        className="touch flex max-w-[52vw] items-center gap-2 rounded-control px-2 font-semibold hover:bg-surface-2 md:max-w-xs">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-700 text-xs font-bold text-white">{(active?.name ?? '?').slice(0, 1).toUpperCase()}</span>
        <span className="truncate">{active?.name}</span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted" aria-hidden />
      </button>
      {open && (
        <ul role="listbox" aria-label="Trocar de empresa" className="absolute left-0 top-full z-50 mt-1 w-72 overflow-hidden rounded-card border border-border bg-surface p-1 shadow-[var(--shadow-card)]">
          {organizations.map((o) => (
            <li key={o.id} role="option" aria-selected={o.id === current}>
              <button onClick={() => o.id !== current && switchOrganization(o.id)} className={cn('flex h-11 w-full items-center gap-2 rounded-control px-3 text-left hover:bg-surface-2')}>
                <span className="min-w-0 flex-1 truncate font-medium">{o.name}</span>
                <span className="text-xs text-muted">{{ owner: 'Dono', admin: 'Admin', operator: 'Operador' }[o.role]}</span>
                {o.id === current && <Check className="h-4 w-4 text-link" aria-hidden />}
              </button>
            </li>
          ))}
          <li className="mt-1 border-t border-border pt-1">
            <a href="/onboarding?nova=1" className="flex h-11 items-center gap-2 rounded-control px-3 text-sm text-link hover:bg-surface-2"><Plus className="h-4 w-4" aria-hidden />Adicionar outra empresa</a>
          </li>
        </ul>
      )}
    </div>
  );
}
