import { describe, expect, it } from 'vitest';
import { marginPercent, stockStatus, suggestReorderQty } from '@/lib/reorder';

describe('sugestão de reposição = mínimo × 2 − saldo, arredondado para cima', () => {
  it('exemplo da spec', () => expect(suggestReorderQty(10, 3)).toBe(17));
  it('arredonda para cima', () => expect(suggestReorderQty(2.5, 0.3)).toBe(5));
  it('nunca menos que 1', () => expect(suggestReorderQty(0, 0)).toBe(1));
  it('saldo negativo soma', () => expect(suggestReorderQty(5, -2)).toBe(12));
});

describe('status do estoque', () => {
  it('ok: saldo > mínimo', () => expect(stockStatus(6, 5)).toBe('ok'));
  it('baixo: 0 < saldo ≤ mínimo', () => { expect(stockStatus(5, 5)).toBe('low'); expect(stockStatus(0.001, 5)).toBe('low'); });
  it('zerado: saldo ≤ 0', () => { expect(stockStatus(0, 5)).toBe('zero'); expect(stockStatus(-3, 5)).toBe('zero'); });
});

describe('margem', () => {
  it('(preço − custo) / preço', () => expect(marginPercent(6, 10)).toBe(40));
  it('sem preço', () => expect(marginPercent(6, 0)).toBeNull());
});
