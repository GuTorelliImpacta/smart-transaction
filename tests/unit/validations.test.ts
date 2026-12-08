import { describe, expect, it } from 'vitest';
import { friendlyError } from '@/lib/messages';
import { isValidDocument, organizationSchema } from '@/lib/validations/organization';
import { movementItemSchema } from '@/lib/validations/movement';
import { productSchema } from '@/lib/validations/product';
import { safeNext } from '@/server/actions/helpers-safe';

describe('CPF/CNPJ', () => {
  it('válidos', () => { expect(isValidDocument('529.982.247-25')).toBe(true); expect(isValidDocument('11.222.333/0001-81')).toBe(true); });
  it('inválidos', () => { expect(isValidDocument('111.111.111-11')).toBe(false); expect(isValidDocument('12345678901')).toBe(false); expect(isValidDocument('123')).toBe(false); });
  it('opcional na empresa', () => expect(organizationSchema.safeParse({ name: 'Loja X', segment: 'adega' }).success).toBe(true));
});

describe('produto', () => {
  it('só nome, unidade e mínimo são obrigatórios; vírgula decimal', () => {
    const r = productSchema.parse({ name: ' Arroz ', unit: 'kg', min_stock: '2,5', cost_price: '', sale_price: '7,90' });
    expect(r).toMatchObject({ name: 'Arroz', min_stock: 2.5, cost_price: 0, sale_price: 7.9 });
  });
  it('rejeita preço negativo', () => expect(productSchema.safeParse({ name: 'A', unit: 'un', min_stock: '0', sale_price: '-1' }).success).toBe(false));
  it('rejeita unidade inexistente', () => expect(productSchema.safeParse({ name: 'A', unit: 'm', min_stock: '0' }).success).toBe(false));
});

describe('movimentação', () => {
  const pid = '3f0c2c2e-5b1a-4a31-8f0e-0d6a3f2f9a11';
  it('saída exige quantidade > 0', () => expect(movementItemSchema.safeParse({ product_id: pid, type: 'sale', quantity: '0' }).success).toBe(false));
  it('ajuste aceita contagem zero', () => expect(movementItemSchema.safeParse({ product_id: pid, type: 'adjustment', quantity: '0' }).success).toBe(true));
  it('perda exige motivo', () => {
    expect(movementItemSchema.safeParse({ product_id: pid, type: 'loss', quantity: '1' }).success).toBe(false);
    expect(movementItemSchema.safeParse({ product_id: pid, type: 'loss', quantity: '1', reason: 'vencido' }).success).toBe(true);
  });
  it('aceita vírgula', () => expect(movementItemSchema.parse({ product_id: pid, type: 'purchase', quantity: '1,5' }).quantity).toBe(1.5));
});

describe('mensagens de erro do banco', () => {
  it('saldo insuficiente diz quanto resta', () => expect(friendlyError({ message: 'insufficient_stock', details: '3', hint: 'un' })).toMatch(/só restam 3 un/));
  it('limite do plano', () => expect(friendlyError({ message: 'plan_limit_products', details: '300' })).toMatch(/300 produtos/));
  it('RLS vira permissão', () => expect(friendlyError({ message: 'new row violates row-level security policy' })).toMatch(/permissão/));
  it('desconhecido não vaza detalhe técnico', () => expect(friendlyError({ message: 'relation "x" does not exist' })).not.toMatch(/relation/));
});

describe('safeNext (open redirect)', () => {
  it.each([['//evil.com', '/app'], ['https://evil.com', '/app'], ['/\\evil', '/app'], ['/app/produtos', '/app/produtos'], [null, '/app']])('%s', (i, o) => expect(safeNext(i as string | null)).toBe(o));
});
