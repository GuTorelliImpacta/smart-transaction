import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page';
import { ProductForm } from '@/components/products/product-form';
import { requireAdmin } from '@/server/queries/context';
import { listCategories } from '@/server/queries/products';

export const metadata: Metadata = { title: 'Novo produto' };

export default async function NewProductPage() {
  const ctx = await requireAdmin();
  const categories = await listCategories(ctx.org.id);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Novo produto" description="Nome, unidade e estoque mínimo bastam. O resto você completa depois." />
      <ProductForm orgId={ctx.org.id} categories={categories} />
    </div>
  );
}
