import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pagination({ page, pageSize, total, params, base }: { page: number; pageSize: number; total: number; params: Record<string, string | undefined>; base: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return <p className="mt-3 text-sm text-muted">{total} {total === 1 ? 'resultado' : 'resultados'}</p>;
  const href = (p: number) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v && sp.set(k, v));
    if (p > 1) sp.set('page', String(p));
    return `${base}?${sp.toString()}`;
  };
  const cls = 'touch inline-flex items-center gap-1 rounded-control border border-border px-3 text-sm font-medium hover:bg-surface-2';
  return (
    <nav aria-label="Paginação" className="mt-4 flex items-center justify-between gap-3">
      <p className="text-sm text-muted">Página {page} de {pages} · {total} resultados</p>
      <div className="flex gap-2">
        {page > 1 ? <Link href={href(page - 1)} className={cls}><ChevronLeft className="h-4 w-4" aria-hidden />Anterior</Link> : <span className={`${cls} pointer-events-none opacity-40`}><ChevronLeft className="h-4 w-4" aria-hidden />Anterior</span>}
        {page < pages ? <Link href={href(page + 1)} className={cls}>Próxima<ChevronRight className="h-4 w-4" aria-hidden /></Link> : <span className={`${cls} pointer-events-none opacity-40`}>Próxima<ChevronRight className="h-4 w-4" aria-hidden /></span>}
      </div>
    </nav>
  );
}
