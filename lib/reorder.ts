/** Sugestão de reposição: mínimo × 2 − saldo atual, arredondado para cima (nunca menos que 1). */
export function suggestReorderQty(minStock: number, currentStock: number): number {
  const raw = Math.ceil(minStock * 2 - currentStock);
  return Math.max(1, raw);
}

export type StockStatus = 'ok' | 'low' | 'zero';

/** OK: saldo > mínimo · Baixo: 0 < saldo ≤ mínimo · Zerado: saldo ≤ 0. */
export function stockStatus(currentStock: number, minStock: number): StockStatus {
  if (currentStock <= 0) return 'zero';
  if (currentStock <= minStock) return 'low';
  return 'ok';
}

export function marginPercent(cost: number, price: number): number | null {
  if (!price || price <= 0) return null;
  return ((price - cost) / price) * 100;
}
