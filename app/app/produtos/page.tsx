import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus, Upload } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badges';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page';
import { Pagination } from '@/components/ui/pagination';
import { ProductFilters } from '@/components/products/product-filters';
import { ProductThumb } from '@/components/products/product-thumb';
import { formatCurrency, formatQuantity } from '@/lib/format';
import { msg } from '@/lib/messages';
import { cn } from '@/lib/utils';
import { getAppContext } from '@/server/queries/context';
import { listCategories, listProducts, signImages, type ProductFilters as Filters } from '@/server/queries/products';

export const metadata: Metadata = { title: 'Produtos' };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await getAppContext();
  const sp = await searchParams;
  const filters: Filters = {
    q: sp.q, category: sp.category, status: sp.status as Filters['status'], archived: sp.arquivados === '1',
    sort: sp.sort as Filters['sort'], dir: sp.dir as Filters['dir'], page: Number(sp.page) || 1,
  };
  const [{ rows, total, page, pageSize }, categories] = await Promise.all([listProducts(ctx.org.id, filters), listCategories(ctx.org.id)]);
  const images = await signImages(rows.map((r) => r.image_path));
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const filtered = Boolean(sp.q || sp.category || sp.status || sp.arquivados);

  return (
    <div>
      <PageHeader title="Produtos" description={`${total} ${total === 1 ? 'produto' : 'produtos'}${filters.archived ? ' arquivados' : ''}`}
        actions={ctx.isAdmin && (
          <>
            <Link href="/app/produtos/importar" className={buttonVariants({ variant: 'outline' })}><Upload className="h-4 w-4" aria-hidden />Importar CSV</Link>
            <Link href="/app/produtos/novo" className={buttonVariants({})}><Plus className="h-4 w-4" aria-hidden />Novo produto</Link>
          </>
        )} />
      <ProductFilters categories={categories} showValueSort={ctx.isAdmin} />

      {rows.length === 0 ? (
        <Card><EmptyState action={ctx.isAdmin && !filtered ? <Link href="/app/produtos/novo" className={buttonVariants({})}>Cadastrar primeiro produto</Link> : undefined}>
          {filtered ? 'Nenhum produto com esses filtros. Limpe a busca para ver tudo.' : msg.empty.products}</EmptyState></Card>
      ) : (
        <>
          {/* desktop: tabela */}
          <Card className="hidden overflow-hidden md:block">
            <table className="w-full text-left text-[15px]">
              <thead className="border-b border-border bg-surface-2/60 text-sm text-muted">
                <tr><th className="px-4 py-3 font-medium">Produto</th><th className="px-4 py-3 font-medium">Categoria</th><th className="px-4 py-3 text-right font-medium">Saldo</th><th className="px-4 py-3 text-right font-medium">Mínimo</th>
                  {ctx.isAdmin && <th className="px-4 py-3 text-right font-medium">Valor em estoque</th>}<th className="px-4 py-3 font-medium">Situação</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-2/50">
                    <td className="px-4 py-2.5"><Link href={`/app/produtos/${p.id}`} className="flex items-center gap-3 font-medium hover:underline">
                      <ProductThumb url={p.image_path ? images[p.image_path] : null} name={p.name} />
                      <span><span className="block">{p.name}</span>{(p.sku || p.barcode) && <span className="num block text-xs font-normal text-muted">{p.sku ?? p.barcode}</span>}</span></Link></td>
                    <td className="px-4 py-2.5 text-muted">{p.category_id ? catName.get(p.category_id) : '—'}</td>
                    <td className="num px-4 py-2.5 text-right font-medium">{formatQuantity(p.current_stock, p.unit)}</td>
                    <td className="num px-4 py-2.5 text-right text-muted">{formatQuantity(p.min_stock, p.unit)}</td>
                    {ctx.isAdmin && <td className="num px-4 py-2.5 text-right">{formatCurrency(p.stock_value)}</td>}
                    <td className="px-4 py-2.5"><StatusBadge status={p.status} />{p.is_archived && <span className="ml-2 text-xs text-muted">arquivado</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          {/* celular: cards com foto, nome, saldo e badge */}
          <ul className="space-y-2 md:hidden">
            {rows.map((p) => (
              <li key={p.id}>
                <Link href={`/app/produtos/${p.id}`} className={cn('flex items-center gap-3 rounded-card border border-border bg-surface p-3', p.is_archived && 'opacity-70')}>
                  <ProductThumb url={p.image_path ? images[p.image_path] : null} name={p.name} size={52} />
                  <div className="min-w-0 flex-1"><p className="truncate font-medium">{p.name}</p>
                    <p className="text-sm text-muted">{p.category_id ? catName.get(p.category_id) : 'Sem categoria'}</p></div>
                  <div className="shrink-0 text-right"><p className="num font-semibold">{formatQuantity(p.current_stock, p.unit)}</p><StatusBadge status={p.status} className="mt-0.5" /></div>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination page={page} pageSize={pageSize} total={total} base="/app/produtos" params={{ q: sp.q, category: sp.category, status: sp.status, arquivados: sp.arquivados, sort: sp.sort, dir: sp.dir }} />
        </>
      )}
    </div>
  );
}
