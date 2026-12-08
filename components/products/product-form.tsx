'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ImagePlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Card, CardBody } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { compressToWebp } from '@/lib/image';
import { formatPercent, parseDecimal } from '@/lib/format';
import { marginPercent } from '@/lib/reorder';
import { UNITS, productSchema, type ProductData, type ProductFormInput } from '@/lib/validations/product';
import { createProduct, updateProduct } from '@/server/actions/products';
import type { Category, ProductDetail } from '@/types/domain';

const num = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v).replace('.', ','));

export function ProductForm({ orgId, categories, product, imageUrl }: { orgId: string; categories: Category[]; product?: ProductDetail; imageUrl?: string | null }) {
  const router = useRouter();
  const { toast } = useToast();
  const isEdit = Boolean(product);
  const productId = React.useMemo(() => product?.id ?? crypto.randomUUID(), [product?.id]);
  const [file, setFile] = React.useState<File | null>(null);
  const [preview, setPreview] = React.useState<string | null>(imageUrl ?? null);
  const [removeImage, setRemoveImage] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const { register, handleSubmit, watch, setError, formState: { errors, isSubmitting } } = useForm<ProductFormInput, unknown, ProductData>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: product?.name ?? '', unit: product?.unit ?? 'un', min_stock: num(product?.min_stock), description: product?.description ?? '',
      category_id: product?.category_id ?? '', sku: product?.sku ?? '', barcode: product?.barcode ?? '',
      cost_price: num(product?.cost_price), sale_price: num(product?.sale_price), initial_stock: '',
    },
  });

  const cost = parseDecimal(watch('cost_price') as string) ?? 0;
  const price = parseDecimal(watch('sale_price') as string) ?? 0;
  const margin = marginPercent(cost, price);

  async function onPick(f: File | undefined) {
    if (!f) return;
    try {
      await compressToWebp(f); // valida tamanho/tipo cedo
      setFile(f);
      setPreview(URL.createObjectURL(f));
      setRemoveImage(false);
      setServerError(null);
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'Imagem inválida.');
    }
  }

  async function uploadImage(): Promise<string | null | undefined> {
    if (removeImage && !file) return null;
    if (!file) return undefined;
    const blob = await compressToWebp(file);
    const path = `${orgId}/${productId}/${crypto.randomUUID()}.webp`;
    const { error } = await createClient().storage.from('product-images').upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000' });
    if (error) throw new Error('Não deu para enviar a foto. Confira sua conexão e tente de novo.');
    return path;
  }

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={handleSubmit(async (_values, e) => {
        setServerError(null);
        const raw = Object.fromEntries(new FormData(e?.target as HTMLFormElement).entries());
        try {
          const imagePath = await uploadImage();
          const res = isEdit ? await updateProduct(product!.id, raw, imagePath) : await createProduct(raw, productId, imagePath ?? null);
          if (!res.ok) {
            if (res.fieldErrors) Object.entries(res.fieldErrors).forEach(([k, m]) => setError(k as keyof ProductFormInput, { message: m }));
            return setServerError(res.error);
          }
          toast({ title: res.message ?? 'Salvo.' });
          router.push(isEdit ? `/app/produtos/${product!.id}` : '/app/produtos');
          router.refresh();
        } catch (err) {
          setServerError(err instanceof Error ? err.message : 'Algo deu errado. Tente de novo.');
        }
      })}
    >
      <Card><CardBody className="grid gap-4 md:grid-cols-[160px_1fr]">
        <div>
          <p className="mb-1.5 text-sm font-medium">Foto</p>
          <div className="relative grid aspect-square w-full max-w-[160px] place-items-center overflow-hidden rounded-card border border-dashed border-border bg-surface-2">
            {preview && !removeImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Foto do produto" className="h-full w-full object-cover" />
            ) : <ImagePlus className="h-8 w-8 text-muted" strokeWidth={1.5} aria-hidden />}
            {preview && !removeImage && <button type="button" aria-label="Remover foto" onClick={() => { setRemoveImage(true); setFile(null); }} className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-black/60 text-white"><X className="h-4 w-4" /></button>}
          </div>
          <label className="mt-2 inline-flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-link hover:underline">
            {preview && !removeImage ? 'Trocar foto' : 'Adicionar foto'}
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => onPick(e.target.files?.[0])} />
          </label>
          <p className="text-xs text-muted">Até 5 MB. Otimizamos para você.</p>
        </div>
        <div className="space-y-4">
          <Field label="Nome" htmlFor="name" error={errors.name?.message}><Input id="name" aria-invalid={!!errors.name} {...register('name')} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Unidade" htmlFor="unit" error={errors.unit?.message}>
              <Select id="unit" {...register('unit')}>{UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}</Select>
            </Field>
            <Field label="Estoque mínimo" htmlFor="min_stock" error={errors.min_stock?.message} hint="Abaixo disso, vira alerta.">
              <Input id="min_stock" inputMode="decimal" placeholder="0" {...register('min_stock')} />
            </Field>
          </div>
          <Field label="Categoria" htmlFor="category_id">
            <Select id="category_id" {...register('category_id')}><option value="">Sem categoria</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          </Field>
        </div>
      </CardBody></Card>

      <Card><CardBody className="grid gap-4 sm:grid-cols-3">
        <Field label="Custo (R$)" htmlFor="cost_price" error={errors.cost_price?.message}><Input id="cost_price" inputMode="decimal" placeholder="0,00" {...register('cost_price')} /></Field>
        <Field label="Preço de venda (R$)" htmlFor="sale_price" error={errors.sale_price?.message}><Input id="sale_price" inputMode="decimal" placeholder="0,00" {...register('sale_price')} /></Field>
        <div><p className="mb-1.5 text-sm font-medium">Margem</p>
          <p className="num flex h-11 items-center font-display text-xl font-semibold">{margin === null ? '—' : formatPercent(margin)}</p></div>
        {!isEdit && (
          <Field label="Estoque inicial" htmlFor="initial_stock" error={errors.initial_stock?.message} hint="Vira um ajuste no histórico, não um saldo digitado." className="sm:col-span-3">
            <Input id="initial_stock" inputMode="decimal" placeholder="0" {...register('initial_stock')} />
          </Field>
        )}
      </CardBody></Card>

      <Card><CardBody className="grid gap-4 sm:grid-cols-2">
        <Field label="SKU (opcional)" htmlFor="sku" error={errors.sku?.message}><Input id="sku" className="num" {...register('sku')} /></Field>
        <Field label="Código de barras (opcional)" htmlFor="barcode" error={errors.barcode?.message}><Input id="barcode" inputMode="numeric" className="num" {...register('barcode')} /></Field>
        <Field label="Descrição (opcional)" htmlFor="description" className="sm:col-span-2"><Textarea id="description" rows={3} {...register('description')} /></Field>
      </CardBody></Card>

      {serverError && <p role="alert" className="rounded-control bg-loss-bg px-3 py-2 text-sm text-loss">{serverError}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancelar</Button>
        <Button type="submit" loading={isSubmitting}>{isEdit ? 'Salvar alterações' : 'Cadastrar produto'}</Button>
      </div>
    </form>
  );
}
