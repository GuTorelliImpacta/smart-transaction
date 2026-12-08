'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { Input, Select } from '@/components/ui/field';
import type { Category } from '@/types/domain';

export function ProductFilters({ categories, showValueSort }: { categories: Category[]; showValueSort: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = React.useState(sp.get('q') ?? '');

  const update = React.useCallback((patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    next.delete('page');
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }, [router, pathname, sp]);

  // busca instantânea (debounce curto)
  React.useEffect(() => {
    const t = setTimeout(() => { if ((sp.get('q') ?? '') !== q) update({ q: q || null }); }, 250);
    return () => clearTimeout(t);
  }, [q, sp, update]);

  return (
    <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome, SKU ou código" aria-label="Buscar produtos" className="pl-9" />
      </div>
      <Select aria-label="Categoria" value={sp.get('category') ?? ''} onChange={(e) => update({ category: e.target.value || null })}>
        <option value="">Todas as categorias</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
      <Select aria-label="Situação do estoque" value={sp.get('status') ?? ''} onChange={(e) => update({ status: e.target.value || null })}>
        <option value="">Todo o estoque</option>
        <option value="alert">Precisa repor</option>
        <option value="low">Baixo</option>
        <option value="zero">Zerado</option>
        <option value="ok">OK</option>
      </Select>
      <Select aria-label="Ordenar" value={`${sp.get('sort') ?? 'name'}:${sp.get('dir') ?? 'asc'}`}
        onChange={(e) => { const [s, d] = e.target.value.split(':'); update({ sort: s === 'name' && d === 'asc' ? null : s, dir: s === 'name' && d === 'asc' ? null : d }); }}>
        <option value="name:asc">Nome (A–Z)</option>
        <option value="name:desc">Nome (Z–A)</option>
        <option value="stock:asc">Menor saldo</option>
        <option value="stock:desc">Maior saldo</option>
        {showValueSort && <option value="value:desc">Maior valor em estoque</option>}
      </Select>
      <label className="flex min-h-[44px] items-center gap-2 text-sm sm:col-span-4">
        <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" checked={sp.get('arquivados') === '1'} onChange={(e) => update({ arquivados: e.target.checked ? '1' : null })} />
        Mostrar arquivados
      </label>
    </div>
  );
}
