'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Input, Select } from '@/components/ui/field';

export function HistoryFilters({ categories, users }: { categories: { id: string; name: string }[]; users: { id: string; name: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const update = (k: string, v: string) => {
    const next = new URLSearchParams(sp.toString());
    v ? next.set(k, v) : next.delete(k);
    next.delete('page');
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const get = (k: string) => sp.get(k) ?? '';
  return (
    <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
      <label className="text-sm"><span className="mb-1 block font-medium">De</span><Input type="date" value={get('from')} onChange={(e) => update('from', e.target.value)} /></label>
      <label className="text-sm"><span className="mb-1 block font-medium">Até</span><Input type="date" value={get('to')} onChange={(e) => update('to', e.target.value)} /></label>
      <label className="text-sm"><span className="mb-1 block font-medium">Tipo</span>
        <Select value={get('type')} onChange={(e) => update('type', e.target.value)}>
          <option value="">Todos</option><option value="purchase">Entrada</option><option value="sale">Saída</option><option value="loss">Perda</option><option value="adjustment">Ajuste</option><option value="reversal">Estorno</option>
        </Select></label>
      <label className="text-sm"><span className="mb-1 block font-medium">Categoria</span>
        <Select value={get('category')} onChange={(e) => update('category', e.target.value)}><option value="">Todas</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></label>
      {users.length > 0 && <label className="text-sm"><span className="mb-1 block font-medium">Usuário</span>
        <Select value={get('user')} onChange={(e) => update('user', e.target.value)}><option value="">Todos</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></label>}
    </div>
  );
}
