import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page';
import { ImportForm } from '@/components/products/import-form';
import { requireAdmin } from '@/server/queries/context';

export const metadata: Metadata = { title: 'Importar produtos' };

export default async function ImportPage() {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Importar produtos" description="Traga sua planilha de uma vez. Estoque inicial vira um ajuste no histórico." />
      <ImportForm />
    </div>
  );
}
