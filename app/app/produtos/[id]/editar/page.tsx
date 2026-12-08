import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/ui/page';
import { ProductForm } from '@/components/products/product-form';
import { requireAdmin } from '@/server/queries/context';
import { getProduct, listCategories, signImages } from '@/server/queries/products';

export const metadata: Metadata = { title: 'Editar produto' };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireAdmin();
  const product = await getProduct(ctx.org.id, id);
  if (!product) notFound();
  const [categories, images] = await Promise.all([listCategories(ctx.org.id), signImages([product.image_path])]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Editar produto" description="O saldo não é editável: ele muda por movimentação (entrada, saída ou ajuste)." />
      <ProductForm orgId={ctx.org.id} categories={categories} product={product} imageUrl={product.image_path ? images[product.image_path] : null} />
    </div>
  );
}
