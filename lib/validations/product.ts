import { z } from 'zod';
import { decimal, optionalText } from './common';

export const UNITS = [
  { value: 'un', label: 'Unidade (un)' },
  { value: 'kg', label: 'Quilo (kg)' },
  { value: 'g', label: 'Grama (g)' },
  { value: 'l', label: 'Litro (l)' },
  { value: 'ml', label: 'Mililitro (ml)' },
  { value: 'cx', label: 'Caixa (cx)' },
  { value: 'pct', label: 'Pacote (pct)' },
] as const;

export const productSchema = z.object({
  name: z.string().trim().min(1, 'Dê um nome ao produto.').max(160),
  unit: z.enum(['un', 'kg', 'g', 'l', 'ml', 'cx', 'pct'], { error: 'Escolha a unidade.' }),
  min_stock: decimal({ label: 'Estoque mínimo', min: 0 }).transform((v) => v ?? 0),
  description: optionalText(1000),
  category_id: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.string().uuid().nullable())
    .optional(),
  sku: optionalText(60),
  barcode: optionalText(60),
  cost_price: decimal({ label: 'Custo', min: 0 }).transform((v) => v ?? 0),
  sale_price: decimal({ label: 'Preço de venda', min: 0 }).transform((v) => v ?? 0),
  initial_stock: decimal({ label: 'Estoque inicial', min: 0 }).optional(),
});
export type ProductFormInput = z.input<typeof productSchema>;
export type ProductData = z.output<typeof productSchema>;
