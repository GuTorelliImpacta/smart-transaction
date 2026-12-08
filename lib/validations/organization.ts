import { z } from 'zod';

export const SEGMENTS = [
  { value: 'mercearia', label: 'Mercearia' },
  { value: 'padaria', label: 'Padaria' },
  { value: 'pizzaria', label: 'Pizzaria / restaurante' },
  { value: 'adega', label: 'Adega' },
  { value: 'autopecas', label: 'Autopeças / oficina' },
  { value: 'barbearia', label: 'Barbearia / salão' },
  { value: 'roupas', label: 'Loja de roupas' },
  { value: 'outro', label: 'Outro' },
] as const;

export const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'] as const;

/** Valida CPF (11) ou CNPJ (14) pelos dígitos verificadores. */
export function isValidDocument(raw: string): boolean {
  const d = raw.replace(/\D/g, '');
  if (d.length === 11) {
    if (/^(\d)\1+$/.test(d)) return false;
    const calc = (len: number) => {
      let sum = 0;
      for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
      const r = (sum * 10) % 11;
      return r === 10 ? 0 : r;
    };
    return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
  }
  if (d.length === 14) {
    if (/^(\d)\1+$/.test(d)) return false;
    const calc = (len: number) => {
      const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
      const sum = w.reduce((acc, wi, i) => acc + wi * Number(d[i]), 0);
      const r = sum % 11;
      return r < 2 ? 0 : 11 - r;
    };
    return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
  }
  return false;
}

export const organizationSchema = z.object({
  name: z.string().trim().min(2, 'Qual o nome do seu negócio?').max(120),
  segment: z.enum(SEGMENTS.map((s) => s.value) as [string, ...string[]], { error: 'Escolha um segmento.' }),
  phone: z.string().trim().max(30).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === '' || (UFS as readonly string[]).includes(v), 'UF inválida.')
    .optional()
    .default(''),
  document: z
    .string()
    .trim()
    .refine((v) => v === '' || isValidDocument(v), 'CPF ou CNPJ inválido. Confira os números ou deixe em branco.')
    .optional()
    .default(''),
});
export type OrganizationInput = z.infer<typeof organizationSchema>;

export const organizationSettingsSchema = organizationSchema.extend({
  allow_negative_stock: z.boolean().default(false),
});
