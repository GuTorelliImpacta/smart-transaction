import { z } from 'zod';
import { parseDecimal } from '@/lib/format';

/** Campo numérico que aceita vírgula ("1,5") vindo de input de texto. */
export const decimal = (opts: { min?: number; max?: number; label: string }) =>
  z
    .union([z.string(), z.number()])
    .transform((v, ctx) => {
      if (v === '' || v === null) return null;
      const n = parseDecimal(v);
      if (n === null) {
        ctx.addIssue({ code: 'custom', message: `${opts.label}: digite um número válido.` });
        return z.NEVER;
      }
      return n;
    })
    .pipe(
      z
        .number()
        .min(opts.min ?? 0, `${opts.label}: não pode ser menor que ${opts.min ?? 0}.`)
        .max(opts.max ?? 999_999_999, `${opts.label}: valor alto demais.`)
        .nullable(),
    );

export const uuid = z.string().uuid();
export const trimmed = (max: number) => z.string().trim().max(max);
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();
