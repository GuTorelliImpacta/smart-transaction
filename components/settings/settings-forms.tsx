'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Field, Input, Select } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { SEGMENTS, UFS, organizationSettingsSchema } from '@/lib/validations/organization';
import { deleteCategory, deleteOrganization, saveCategory, updateOrganization } from '@/server/actions/organization';
import type { Category, Organization } from '@/types/domain';

type In = z.input<typeof organizationSettingsSchema>;

export function CompanyForm({ org, readOnly }: { org: Organization; readOnly: boolean }) {
  const { toast } = useToast();
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<In>({
    resolver: zodResolver(organizationSettingsSchema),
    defaultValues: { name: org.name, segment: org.segment, phone: org.phone ?? '', city: org.city ?? '', state: org.state ?? '', document: org.document ?? '', allow_negative_stock: org.allow_negative_stock },
  });
  return (
    <Card>
      <CardHeader><CardTitle>Dados da empresa</CardTitle></CardHeader>
      <CardBody>
        <form noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit(async (v) => {
          setError(null);
          const r = await updateOrganization(v);
          if (!r.ok) return setError(r.error);
          toast({ title: r.message ?? 'Salvo.' }); router.refresh();
        })}>
          <fieldset disabled={readOnly} className="contents">
            <Field label="Nome fantasia" htmlFor="s-name" error={errors.name?.message}><Input id="s-name" {...register('name')} /></Field>
            <Field label="Segmento" htmlFor="s-seg" error={errors.segment?.message}><Select id="s-seg" {...register('segment')}>{SEGMENTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select></Field>
            <Field label="Telefone / WhatsApp" htmlFor="s-phone"><Input id="s-phone" type="tel" inputMode="tel" {...register('phone')} /></Field>
            <Field label="CNPJ ou CPF" htmlFor="s-doc" error={errors.document?.message}><Input id="s-doc" inputMode="numeric" {...register('document')} /></Field>
            <Field label="Cidade" htmlFor="s-city"><Input id="s-city" {...register('city')} /></Field>
            <Field label="UF" htmlFor="s-uf" error={errors.state?.message}><Select id="s-uf" {...register('state')}><option value="">—</option>{UFS.map((u) => <option key={u}>{u}</option>)}</Select></Field>
            <label className="flex items-start gap-2.5 sm:col-span-2"><input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--primary)]" {...register('allow_negative_stock')} />
              <span><span className="block font-medium">Permitir estoque negativo</span><span className="text-sm text-muted">Por padrão, o sistema bloqueia uma saída maior que o saldo. Ligue só se você lança as vendas antes das compras.</span></span></label>
          </fieldset>
          {error && <p role="alert" className="rounded-control bg-loss-bg px-3 py-2 text-sm text-loss sm:col-span-2">{error}</p>}
          {!readOnly ? <div className="sm:col-span-2"><Button type="submit" loading={isSubmitting}>Salvar</Button></div> : <p className="text-sm text-muted sm:col-span-2">Só o dono altera os dados da empresa.</p>}
        </form>
      </CardBody>
    </Card>
  );
}

export function CategoriesPanel({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = React.useState('');
  const [editing, setEditing] = React.useState<Category | null>(null);
  const [color, setColor] = React.useState('#2F5BFF');
  const submit = async () => {
    const r = await saveCategory({ id: editing?.id, name: editing ? editing.name : name, color: editing ? editing.color : color });
    toast(r.ok ? { title: 'Categoria salva.' } : { title: r.error, kind: 'error' });
    if (r.ok) { setName(''); setEditing(null); router.refresh(); }
  };
  return (
    <Card>
      <CardHeader><CardTitle>Categorias</CardTitle></CardHeader>
      <CardBody className="space-y-3">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <label className="sr-only" htmlFor="cat-name">Nome da categoria</label>
          <Input id="cat-name" placeholder="Nova categoria" value={editing ? editing.name : name} onChange={(e) => (editing ? setEditing({ ...editing, name: e.target.value }) : setName(e.target.value))} />
          <input type="color" aria-label="Cor" value={editing ? editing.color : color} onChange={(e) => (editing ? setEditing({ ...editing, color: e.target.value }) : setColor(e.target.value))} className="h-11 w-12 shrink-0 cursor-pointer rounded-control border border-border bg-surface p-1" />
          <Button type="submit"><Plus className="h-4 w-4" aria-hidden />{editing ? 'Salvar' : 'Adicionar'}</Button>
          {editing && <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button>}
        </form>
        <ul className="divide-y divide-border">
          {categories.map((c) => (
            <li key={c.id} className="flex min-h-[48px] items-center justify-between gap-2">
              <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: c.color }} aria-hidden />{c.name}</span>
              <span className="flex gap-1">
                <Button size="icon" variant="ghost" aria-label={`Editar ${c.name}`} onClick={() => setEditing(c)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" aria-label={`Excluir ${c.name}`} onClick={async () => { const r = await deleteCategory(c.id); toast(r.ok ? { title: 'Categoria excluída. Os produtos ficam sem categoria.' } : { title: r.error, kind: 'error' }); router.refresh(); }}><Trash2 className="h-4 w-4 text-loss" /></Button>
              </span>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}

export function DataPanel({ orgName }: { orgName: string }) {
  const [open, setOpen] = React.useState(false);
  const [confirm, setConfirm] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  return (
    <Card>
      <CardHeader><CardTitle>Seus dados (LGPD)</CardTitle></CardHeader>
      <CardBody className="space-y-4">
        <p className="text-muted">Você é dono dos dados da empresa. Pode baixar tudo quando quiser ou excluir a empresa de vez.</p>
        <div className="flex flex-wrap gap-2">
          <a href="/api/export/organization" className="touch inline-flex items-center gap-2 rounded-control border border-border px-4 font-medium hover:bg-surface-2"><Download className="h-4 w-4" aria-hidden />Exportar todos os dados (JSON)</a>
          <Button variant="ghost" className="text-loss" onClick={() => setOpen(true)}><Trash2 className="h-4 w-4" aria-hidden />Excluir empresa</Button>
        </div>
      </CardBody>
      <ConfirmDialog open={open} onClose={() => setOpen(false)} title="Excluir a empresa?" confirmLabel="Excluir tudo para sempre"
        description={<><p>Isso apaga produtos, movimentações, equipe e assinatura de <strong>{orgName}</strong>. Não dá para desfazer. Baixe uma cópia antes.</p>
          <label htmlFor="del-confirm" className="mb-1.5 mt-4 block text-sm font-medium">Digite o nome da empresa para confirmar</label>
          <Input id="del-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} />{error && <p role="alert" className="mt-2 text-sm text-loss">{error}</p>}</>}
        onConfirm={async () => { const r = await deleteOrganization(confirm); if (r && !r.ok) setError(r.error); }} />
    </Card>
  );
}
