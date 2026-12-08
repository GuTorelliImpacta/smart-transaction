import { describe, expect, it } from 'vitest';
import { formatCurrency, formatQuantity, parseDecimal } from '@/lib/format';

describe('parseDecimal', () => {
  it.each([
    ['1,5', 1.5], ['1.234,56', 1234.56], ['1234.56', 1234.56], ['R$ 10,00', 10], ['1.234', 1234],
    ['0,001', 0.001], ['  7 ', 7], ['1,234.56', 1234.56],
  ])('%s → %s', (input, out) => expect(parseDecimal(input)).toBe(out));
  it.each(['', 'abc', '-', null, undefined])('%s → null', (v) => expect(parseDecimal(v as string)).toBeNull());
});

describe('formatação pt-BR', () => {
  it('moeda', () => expect(formatCurrency(1234.56).replace(/\s/g, ' ')).toBe('R$ 1.234,56'));
  it('moeda nula', () => expect(formatCurrency(null)).toBe('—'));
  it('quantidade com unidade', () => expect(formatQuantity(2.5, 'kg')).toBe('2,5 kg'));
});
