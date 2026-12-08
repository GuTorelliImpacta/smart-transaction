'use client';

import * as React from 'react';
import { LogOut } from 'lucide-react';

export function UserMenu({ name, email, onSignOut }: { name: string; email: string; onSignOut: () => void }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const onClick = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);
  const initials = (name || email).split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Menu do usuário"
        className="touch grid place-items-center"><span className="grid h-9 w-9 place-items-center rounded-full bg-surface-2 text-sm font-semibold">{initials}</span></button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-1 w-64 rounded-card border border-border bg-surface p-1 shadow-[var(--shadow-card)]">
          <div className="px-3 py-2"><p className="truncate font-medium">{name || 'Você'}</p><p className="truncate text-sm text-muted">{email}</p></div>
          <button role="menuitem" onClick={onSignOut} className="flex h-11 w-full items-center gap-2 rounded-control px-3 text-left text-loss hover:bg-surface-2"><LogOut className="h-4 w-4" aria-hidden />Sair</button>
        </div>
      )}
    </div>
  );
}
