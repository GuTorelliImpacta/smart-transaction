import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page';
import { CategoriesPanel, CompanyForm, DataPanel } from '@/components/settings/settings-forms';
import { requireAdmin } from '@/server/queries/context';
import { listCategories } from '@/server/queries/products';

export const metadata: Metadata = { title: 'Configurações' };

export default async function SettingsPage() {
  const ctx = await requireAdmin();
  const categories = await listCategories(ctx.org.id);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Configurações" description="Empresa, categorias e preferências." />
      <CompanyForm org={ctx.org} readOnly={!ctx.isOwner} />
      <CategoriesPanel categories={categories} />
      {ctx.isOwner && <DataPanel orgName={ctx.org.name} />}
    </div>
  );
}
