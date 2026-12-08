'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { CornerDownLeft, Search } from 'lucide-react';
import { Sheet } from '@/components/ui/sheet';
import { Input } from '@/components/ui/field';
import { createClient } from '@/lib/supabase/client';
import { useApp } from './app-context';
import { NAV } from './nav';
import { formatQuantity } from '@/lib/format';

export function GlobalSearch() {
  const app = useApp();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState('');
  const [active, setActive] = React.useState(0);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const { data: products = [] } = useQuery({
    queryKey: ['global-search', app.orgId, q],
    enabled: open && q.trim().length >= 2,
    queryFn: async () => {
      const s = q.replace(/[,()%*\\]/g, ' ').trim();
      const { data } = await createClient().from('v_stock_overview').select('id, name, sku, unit, current_stock')
        .eq('organization_id', app.orgId).or(`name.ilike.%${s}%,sku.ilike.%${s}%,barcode.ilike.%${s}%`).order('name').limit(6);
      return (data ?? []) as unknown as { id: string; name: string; sku: string | null; unit: string; current_stock: number }[];
    },
  });

  const pages = NAV.filter((i) => !i.show || (i.show === 'admin' ? app.isAdmin : app.role === 'owner'))
    .filter((i) => !q || i.label.toLowerCase().includes(q.toLowerCase()));
  const results = [
    ...products.map((p) => ({ key: p.id, label: p.name, hint: `${formatQuantity(p.current_stock, p.unit)}${p.sku ? ` · ${p.sku}` : ''}`, href: `/app/produtos/${p.id}` })),
    ...pages.map((p) => ({ key: p.href, label: p.label, hint: 'Ir para', href: p.href })),
  ];
  const go = (href: string) => { setOpen(false); setQ(''); router.push(href); };

  return (
    <>
      <button onClick={() => setOpen(true)} className="touch flex items-center gap-2 rounded-control text-muted hover:bg-surface-2 md:border md:border-border md:bg-surface md:px-3" aria-label="Buscar (Ctrl+K)">
        <Search className="mx-auto h-5 w-5 md:mx-0 md:h-4 md:w-4" aria-hidden />
        <span className="hidden text-sm md:inline">Buscar</span>
        <kbd className="hidden rounded border border-border px-1.5 text-xs md:inline">Ctrl K</kbd>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Buscar">
        <Input autoFocus placeholder="Produto, SKU ou página…" value={q} aria-label="Buscar"
          onChange={(e) => { setQ(e.target.value); setActive(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            if (e.key === 'Enter' && results[active]) go(results[active].href);
          }} />
        <ul className="mt-3 space-y-0.5" role="listbox">
          {results.map((r, i) => (
            <li key={r.key} role="option" aria-selected={i === active}>
              <button onClick={() => go(r.href)} onMouseEnter={() => setActive(i)} className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-control px-3 text-left ${i === active ? 'bg-surface-2' : ''}`}>
                <span className="truncate font-medium">{r.label}</span><span className="flex items-center gap-2 text-sm text-muted">{r.hint}{i === active && <CornerDownLeft className="h-3.5 w-3.5" aria-hidden />}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && <li className="px-3 py-4 text-sm text-muted">Nada encontrado. Tente outro nome.</li>}
        </ul>
      </Sheet>
    </>
  );
}
