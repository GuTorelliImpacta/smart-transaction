import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badges';
import { ProductActions } from '@/components/products/product-actions';
import { ProductThumb } from '@/components/products/product-thumb';
import { MovementList } from '@/components/movements/movement-list';
import { formatCurrency, formatPercent, formatQuantity } from '@/lib/format';
import { marginPercent } from '@/lib/reorder';
import { getAppContext } from '@/server/queries/context';
import { productTimeline } from '@/server/queries/movements';
import { getProduct, listCategories, signImages } from '@/server/queries/products';

export const metadata: Metadata = { title: 'Produto' };

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getAppContext();
  const product = await getProduct(ctx.org.id, id);
  if (!product) notFound();
  const [timeline, categories] = await Promise.all([productTimeline(ctx.org.id, id), listCategories(ctx.org.id)]);
  const images = await signImages([product.image_path]);
  const category = categories.find((c) => c.id === product.category_id)?.name;
  const margin = ctx.isAdmin ? marginPercent(Number(product.cost_price ?? 0), Number(product.sale_price)) : null;

  return (
    <div className="space-y-5">
      <Link href="/app/produtos" className="inline-flex min-h-[44px] items-center gap-1 text-sm text-muted hover:text-text"><ChevronLeft className="h-4 w-4" aria-hidden />Produtos</Link>
      <div className="flex flex-wrap items-start gap-4">
        <ProductThumb url={product.image_path ? images[product.image_path] : null} name={product.name} size={88} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl md:text-3xl">{product.name}</h1>
          <p className="mt-1 text-muted">{[category, product.sku && `SKU ${product.sku}`, product.barcode && `EAN ${product.barcode}`].filter(Boolean).join(' · ') || 'Sem categoria'}</p>
          {product.description && <p className="mt-2 max-w-2xl">{product.description}</p>}
        </div>
        <StatusBadge status={product.status} className="text-sm" />
      </div>
      <ProductActions id={product.id} name={product.name} archived={product.is_archived} hasMovements={timeline.length > 0} isAdmin={ctx.isAdmin} />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Números do produto">
        <Card className="p-4"><p className="text-sm text-muted">Saldo atual</p><p className="num font-display text-3xl font-semibold">{formatQuantity(product.current_stock, product.unit)}</p></Card>
        <Card className="p-4"><p className="text-sm text-muted">Mínimo</p><p className="num font-display text-3xl font-semibold">{formatQuantity(product.min_stock, product.unit)}</p>
          {product.status !== 'ok' && <p className="mt-1 text-sm text-low">Sugestão de compra: {formatQuantity(product.suggested_qty, product.unit)}</p>}</Card>
        <Card className="p-4"><p className="text-sm text-muted">Preço de venda</p><p className="num font-display text-3xl font-semibold">{formatCurrency(product.sale_price)}</p></Card>
        {ctx.isAdmin ? (
          <Card className="p-4"><p className="text-sm text-muted">Valor em estoque</p><p className="num font-display text-3xl font-semibold">{formatCurrency(product.stock_value)}</p>
            <p className="mt-1 text-sm text-muted">Custo {formatCurrency(product.cost_price)} · margem {margin === null ? '—' : formatPercent(margin)}</p></Card>
        ) : <Card className="p-4"><p className="text-sm text-muted">Unidade</p><p className="font-display text-3xl font-semibold">{product.unit}</p></Card>}
      </section>

      <Card>
        <CardHeader><CardTitle>Linha do tempo</CardTitle></CardHeader>
        <CardBody><MovementList rows={timeline} tz={ctx.org.timezone} canReverse={ctx.isAdmin} hideProduct /></CardBody>
      </Card>
    </div>
  );
}
