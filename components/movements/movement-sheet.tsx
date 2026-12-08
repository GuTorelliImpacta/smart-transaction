'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, animate, motion } from 'motion/react';
import { Check, Loader2, Plus, ScanBarcode, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { StatusBadge, TYPE_META } from '@/components/ui/badges';
import { useApp } from '@/components/layout/app-context';
import { createClient } from '@/lib/supabase/client';
import { formatCurrency, formatQuantity, parseDecimal } from '@/lib/format';
import { msg } from '@/lib/messages';
import { cn } from '@/lib/utils';
import { LOSS_REASONS, MOVEMENT_TYPES } from '@/lib/validations/movement';
import { registerBatch, registerMovement, reverseMovement } from '@/server/actions/movements';
import type { ProductUnit, StockStatusValue } from '@/types/domain';
import type { OpenOptions } from './movement-provider';
import { BarcodeScanner, barcodeSupported } from './barcode-scanner';

type Kind = 'purchase' | 'sale' | 'loss' | 'adjustment';
interface Hit {
  id: string; name: string; sku: string | null; barcode: string | null; unit: ProductUnit;
  current_stock: number; sale_price: number; cost_price: number | null; status: StockStatusValue; image_path: string | null;
}
interface BatchItem { product: Hit; quantity: string; unitValue: string }

const COLORS: Record<Kind, string> = { purchase: '#14B8A6', sale: '#6366F1', loss: '#E11D48', adjustment: '#8B5CF6' };

function useProductSearch(orgId: string, q: string) {
  return useQuery({
    queryKey: ['product-search', orgId, q],
    queryFn: async (): Promise<Hit[]> => {
      const supabase = createClient();
      let query = supabase
        .from('v_stock_overview')
        .select('id, name, sku, barcode, unit, current_stock, sale_price, cost_price, status, image_path')
        .eq('organization_id', orgId)
        .eq('is_archived', false)
        .order('name')
        .limit(8);
      const s = q.replace(/[,()%*\\]/g, ' ').trim();
      if (s) query = query.or(`name.ilike.%${s}%,sku.ilike.%${s}%,barcode.ilike.%${s}%`);
      const { data } = await query;
      return (data ?? []) as unknown as Hit[];
    },
    placeholderData: (prev) => prev,
  });
}

function CheckDraw() {
  return (
    <svg viewBox="0 0 52 52" className="h-16 w-16" aria-hidden>
      <circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" strokeWidth="2" opacity=".2" />
      <motion.path d="m15 27 8 8 15-17" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} />
    </svg>
  );
}

function CountUp({ from, to, unit }: { from: number; to: number; unit: string }) {
  const [v, setV] = React.useState(from);
  React.useEffect(() => {
    const c = animate(from, to, { duration: 0.6, ease: [0.22, 1, 0.36, 1], onUpdate: setV });
    return () => c.stop();
  }, [from, to]);
  return <span className="num">{formatQuantity(Math.round(v * 1000) / 1000, unit)}</span>;
}

export function MovementSheet({ open, initial, onClose }: { open: boolean; initial: OpenOptions; onClose: () => void }) {
  const app = useApp();
  const router = useRouter();
  const { toast } = useToast();
  const canAdjust = app.isAdmin;
  const types = MOVEMENT_TYPES.filter((t) => t.value !== 'adjustment' || canAdjust);

  const [type, setType] = React.useState<Kind>(initial.type ?? 'sale');
  const [product, setProduct] = React.useState<Hit | null>(null);
  const [q, setQ] = React.useState(initial.product?.name ?? '');
  const [qty, setQty] = React.useState('');
  const [value, setValue] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [note, setNote] = React.useState('');
  const [when, setWhen] = React.useState('');
  const [batch, setBatch] = React.useState<BatchItem[]>([]);
  const [batchMode, setBatchMode] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<{ from: number; to: number; unit: string; text: string } | null>(null);
  const [scanning, setScanning] = React.useState(false);
  const [canScan, setCanScan] = React.useState(false);
  const idemKey = React.useRef(crypto.randomUUID());
  const qtyRef = React.useRef<HTMLInputElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => setCanScan(barcodeSupported()), []);
  const { data: hits, isFetching } = useProductSearch(app.orgId, product ? '' : q);

  // produto pré-selecionado (ex.: botão Movimentar na página do produto)
  React.useEffect(() => {
    if (!initial.product) return;
    createClient().from('v_stock_overview').select('id, name, sku, barcode, unit, current_stock, sale_price, cost_price, status, image_path')
      .eq('id', initial.product.id).maybeSingle().then(({ data }) => data && pick(data as unknown as Hit));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial.product?.id]);

  function defaultValueFor(p: Hit, t: Kind): string {
    const v = t === 'purchase' ? p.cost_price : t === 'sale' ? p.sale_price : null;
    return v ? String(v).replace('.', ',') : '';
  }
  function pick(p: Hit, t: Kind = type) {
    setProduct(p);
    setQ(p.name);
    setValue(defaultValueFor(p, t));
    setError(null);
    setTimeout(() => qtyRef.current?.focus(), 50);
  }
  function chooseType(t: Kind) {
    setType(t);
    setError(null);
    if (product) setValue(defaultValueFor(product, t));
    if (t === 'adjustment') setBatchMode(false);
  }
  function reset(keepType = true) {
    setProduct(null); setQ(''); setQty(''); setValue(''); setReason(''); setNote(''); setWhen(''); setError(null);
    idemKey.current = crypto.randomUUID();
    if (!keepType) setType('sale');
    setTimeout(() => searchRef.current?.focus(), 50);
  }

  const qtyNum = parseDecimal(qty);
  const valueNum = value === '' ? null : parseDecimal(value);
  const diff = type === 'adjustment' && product && qtyNum !== null ? qtyNum - Number(product.current_stock) : null;
  const showValue = type === 'purchase' || type === 'sale';
  const valueLabel = type === 'purchase' ? 'Custo unitário' : 'Preço unitário';
  const showValueField = showValue && (type === 'sale' || app.isAdmin);

  function validateCurrent(): string | null {
    if (!product) return 'Escolha um produto.';
    if (qtyNum === null || qtyNum < 0 || (type !== 'adjustment' && qtyNum <= 0)) return msg.invalidQuantity;
    if (type === 'loss' && !reason) return 'Escolha o motivo da perda.';
    if (type === 'adjustment' && diff === 0) return msg.noDifference;
    if (value !== '' && (valueNum === null || valueNum < 0)) return 'O valor está estranho. Confira.';
    return null;
  }

  async function undo(movementId: string) {
    const r = await reverseMovement({ movement_id: movementId, reason: 'Desfeito pelo usuário', idempotency_key: crypto.randomUUID() });
    toast(r.ok ? { title: 'Movimentação desfeita.' } : { title: r.error, kind: 'error' });
    router.refresh();
  }

  async function submitSingle() {
    const problem = validateCurrent();
    if (problem) return setError(problem);
    setBusy(true); setError(null);
    const res = await registerMovement({
      product_id: product!.id, type, quantity: qty,
      unit_value: showValueField && value !== '' ? value : undefined,
      reason: type === 'loss' ? reason : type === 'adjustment' ? 'Contagem de inventário' : undefined,
      note: note || undefined,
      occurred_at: app.isAdmin && when ? new Date(when).toISOString() : undefined,
      idempotency_key: idemKey.current,
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    navigator.vibrate?.(30);
    const text = msg.movementSaved(type, product!.name, String(res.data.balance_after), product!.unit);
    setDone({ from: Number(product!.current_stock), to: res.data.balance_after, unit: product!.unit, text });
    router.refresh();
    const id = res.data.id;
    setTimeout(() => {
      onClose();
      setDone(null);
      reset();
      toast({ title: text, action: { label: 'Desfazer', onClick: () => void undo(id) } });
    }, 900);
  }

  function addToBatch() {
    const problem = validateCurrent();
    if (problem) return setError(problem);
    setBatch((b) => [...b, { product: product!, quantity: qty, unitValue: showValueField ? value : '' }]);
    reset();
  }

  async function submitBatch() {
    if (batch.length === 0) return setError('Adicione pelo menos um produto à lista.');
    setBusy(true); setError(null);
    const res = await registerBatch({
      idempotency_key: idemKey.current,
      items: batch.map((i) => ({
        product_id: i.product.id, type, quantity: i.quantity,
        unit_value: i.unitValue !== '' ? i.unitValue : undefined,
        reason: type === 'loss' ? reason || 'outro' : undefined,
      })),
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    navigator.vibrate?.(30);
    const text = `${TYPE_META[type].label} registrada: ${res.data.count} ${res.data.count === 1 ? 'item' : 'itens'}.`;
    setDone({ from: 0, to: res.data.count, unit: 'itens', text });
    router.refresh();
    setTimeout(() => { onClose(); setDone(null); setBatch([]); reset(); toast({ title: text }); }, 900);
  }

  function handleClose() {
    if (busy) return;
    onClose();
    setDone(null);
  }

  const readOnly = !app.canWrite;

  return (
    <Sheet open={open} onClose={handleClose} title={batchMode ? 'Movimentar vários itens' : 'Movimentar'}>
      <div className="relative">
        {readOnly ? (
          <p className="rounded-control bg-low-bg px-3 py-3 text-low">{msg.subscriptionInactive}</p>
        ) : done ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center" style={{ color: COLORS[type] }} role="status">
            <CheckDraw />
            <p className="text-lg font-semibold text-text">{done.text}</p>
            {!batchMode && <p className="text-muted">Saldo: <CountUp from={done.from} to={done.to} unit={done.unit} /></p>}
          </div>
        ) : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void (batchMode ? addToBatch() : submitSingle()); }}>
            {/* tipo */}
            <div role="radiogroup" aria-label="Tipo de movimentação" className="relative grid rounded-control bg-surface-2 p-1" style={{ gridTemplateColumns: `repeat(${types.length}, 1fr)` }}>
              {types.map((t) => {
                const active = type === t.value;
                return (
                  <button key={t.value} type="button" role="radio" aria-checked={active} onClick={() => chooseType(t.value)}
                    className={cn('touch relative z-10 rounded-[8px] text-sm font-semibold transition-colors', active ? 'text-white' : 'text-muted hover:text-text')}>
                    {active && <motion.span layoutId="type-pill" className="absolute inset-0 -z-10 rounded-[8px]" style={{ background: COLORS[t.value] }} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* produto */}
            <div>
              <label htmlFor="mv-search" className="mb-1.5 block text-sm font-medium">Produto</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                <Input id="mv-search" ref={searchRef} autoFocus={!initial.product} autoComplete="off" value={q} placeholder="Buscar por nome, SKU ou código"
                  className={cn('pl-9', canScan && 'pr-12')}
                  onChange={(e) => { setQ(e.target.value); if (product) setProduct(null); }} />
                {canScan && (
                  <button type="button" onClick={() => setScanning(true)} aria-label="Ler código de barras"
                    className="touch absolute right-0 top-1/2 grid -translate-y-1/2 place-items-center text-muted hover:text-text"><ScanBarcode className="h-5 w-5" /></button>
                )}
                {isFetching && !product && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted" aria-hidden />}
              </div>
              {!product && (
                <ul className="mt-2 max-h-48 divide-y divide-border overflow-y-auto rounded-control border border-border" role="listbox" aria-label="Produtos encontrados">
                  {(hits ?? []).length === 0 && <li className="px-3 py-3 text-sm text-muted">Nenhum produto com esse nome. Confira a busca ou cadastre um novo.</li>}
                  {(hits ?? []).map((h) => (
                    <li key={h.id} role="option" aria-selected={false}>
                      <button type="button" onClick={() => pick(h)} className="flex min-h-[48px] w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-surface-2">
                        <span className="min-w-0"><span className="block truncate font-medium">{h.name}</span>
                          <span className="block text-xs text-muted">{h.sku ?? h.barcode ?? ' '}</span></span>
                        <span className="flex shrink-0 items-center gap-2"><span className="num text-sm">{formatQuantity(h.current_stock, h.unit)}</span><StatusBadge status={h.status} /></span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {product && (
                <p className="mt-1.5 text-sm text-muted">Saldo atual: <strong className="num text-text">{formatQuantity(product.current_stock, product.unit)}</strong></p>
              )}
            </div>

            {/* quantidade e valor */}
            <div className={cn('grid gap-3', showValueField ? 'grid-cols-2' : 'grid-cols-1')}>
              <div>
                <label htmlFor="mv-qty" className="mb-1.5 block text-sm font-medium">{type === 'adjustment' ? 'Quantidade contada' : 'Quantidade'}{product ? ` (${product.unit})` : ''}</label>
                <Input id="mv-qty" ref={qtyRef} inputMode="decimal" autoComplete="off" placeholder="0" value={qty} onChange={(e) => setQty(e.target.value)} className="num text-lg font-semibold" />
              </div>
              {showValueField && (
                <div>
                  <label htmlFor="mv-value" className="mb-1.5 block text-sm font-medium">{valueLabel}</label>
                  <Input id="mv-value" inputMode="decimal" autoComplete="off" placeholder="0,00" value={value} onChange={(e) => setValue(e.target.value)} className="num" />
                </div>
              )}
            </div>
            {type === 'adjustment' && product && diff !== null && (
              <p className={cn('rounded-control px-3 py-2 text-sm', diff === 0 ? 'bg-surface-2 text-muted' : diff > 0 ? 'bg-in-bg text-in' : 'bg-loss-bg text-loss')} role="status">
                {diff === 0 ? msg.noDifference : <>Diferença: <strong className="num">{diff > 0 ? '+' : ''}{formatQuantity(diff, product.unit)}</strong> (de {formatQuantity(product.current_stock, product.unit)} para {formatQuantity(qtyNum ?? 0, product.unit)})</>}
              </p>
            )}
            {showValueField && qtyNum && valueNum ? (
              <p className="text-sm text-muted">Total: <strong className="num text-text">{formatCurrency(qtyNum * valueNum)}</strong></p>
            ) : null}

            {type === 'loss' && (
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">Motivo da perda</legend>
                <div className="flex flex-wrap gap-2">
                  {LOSS_REASONS.map((r) => (
                    <button key={r.value} type="button" aria-pressed={reason === r.value} onClick={() => setReason(r.value)}
                      className={cn('touch rounded-full border px-3.5 text-sm font-medium transition-colors', reason === r.value ? 'border-loss bg-loss-bg text-loss' : 'border-border hover:bg-surface-2')}>{r.label}</button>
                  ))}
                </div>
              </fieldset>
            )}

            <details className="group text-sm">
              <summary className="cursor-pointer select-none py-1 font-medium text-link">Mais opções</summary>
              <div className="mt-2 space-y-3">
                <div>
                  <label htmlFor="mv-note" className="mb-1.5 block font-medium">Observação</label>
                  <Textarea id="mv-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: nota 1234 do fornecedor" />
                </div>
                {app.isAdmin && (
                  <div>
                    <label htmlFor="mv-when" className="mb-1.5 block font-medium">Data e hora (até 7 dias atrás)</label>
                    <Input id="mv-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)}
                      min={new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 16)} max={new Date().toISOString().slice(0, 16)} />
                  </div>
                )}
              </div>
            </details>

            {/* lote */}
            {type !== 'adjustment' && (
              <label className="flex min-h-[44px] items-center gap-2.5 text-sm">
                <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" checked={batchMode} onChange={(e) => { setBatchMode(e.target.checked); setBatch([]); }} />
                Lançar vários produtos de uma vez (ex.: nota do fornecedor)
              </label>
            )}
            <AnimatePresence initial={false}>
              {batchMode && batch.length > 0 && (
                <motion.ul layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="divide-y divide-border overflow-hidden rounded-control border border-border">
                  {batch.map((i, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                      <span className="min-w-0 truncate">{i.product.name}</span>
                      <span className="flex items-center gap-2"><span className="num font-medium">{i.quantity} {i.product.unit}</span>
                        <button type="button" aria-label={`Remover ${i.product.name}`} onClick={() => setBatch((b) => b.filter((_, k) => k !== idx))} className="touch -my-2 grid place-items-center text-muted hover:text-loss"><Trash2 className="h-4 w-4" /></button></span>
                    </li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>

            {error && <p role="alert" className="rounded-control bg-loss-bg px-3 py-2 text-sm text-loss">{error}</p>}

            {batchMode ? (
              <div className="flex gap-2">
                <Button type="submit" variant="outline" className="flex-1"><Plus className="h-4 w-4" />Adicionar à lista</Button>
                <Button type="button" className="flex-1" onClick={submitBatch} loading={busy} disabled={batch.length === 0}><Check className="h-4 w-4" />Confirmar {batch.length || ''}</Button>
              </div>
            ) : (
              <Button type="submit" size="lg" className="w-full text-white" loading={busy} style={{ background: COLORS[type] }}>
                <Check className="h-5 w-5" />Confirmar {TYPE_META[type].label.toLowerCase()}
              </Button>
            )}
          </form>
        )}
      </div>
      {scanning && <BarcodeScanner onClose={() => setScanning(false)} onDetect={(code) => { setScanning(false); setQ(code); setProduct(null); }} />}
    </Sheet>
  );
}
