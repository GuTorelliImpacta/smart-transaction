import { z } from 'zod';
import { decimal } from './common';

export const LOSS_REASONS = [
  { value: 'vencido', label: 'Vencido' },
  { value: 'quebrado', label: 'Quebrado' },
  { value: 'furto', label: 'Furto' },
  { value: 'consumo interno', label: 'Consumo interno' },
  { value: 'outro', label: 'Outro' },
] as const;

export const MOVEMENT_TYPES = [
  { value: 'purchase', label: 'Entrada', verb: 'Entrada' },
  { value: 'sale', label: 'Saída', verb: 'Saída' },
  { value: 'loss', label: 'Perda', verb: 'Perda' },
  { value: 'adjustment', label: 'Ajuste', verb: 'Ajuste' },
] as const;

export const movementItemSchema = z
  .object({
    product_id: z.string().uuid('Escolha um produto.'),
    type: z.enum(['purchase', 'sale', 'loss', 'adjustment']),
    quantity: decimal({ label: 'Quantidade', min: 0 }).transform((v) => v ?? 0),
    unit_value: decimal({ label: 'Valor', min: 0 }).optional(),
    reason: z.string().trim().max(200).optional(),
    note: z.string().trim().max(500).optional(),
    occurred_at: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.type !== 'adjustment' && v.quantity <= 0)
      ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'Informe uma quantidade maior que zero.' });
    if (v.type === 'loss' && !v.reason)
      ctx.addIssue({ code: 'custom', path: ['reason'], message: 'Perda precisa de um motivo.' });
  });

export const movementSchema = movementItemSchema.and(z.object({ idempotency_key: z.string().uuid() }));
export const batchSchema = z.object({
  idempotency_key: z.string().uuid(),
  items: z.array(movementItemSchema).min(1, 'Adicione pelo menos um produto.').max(200),
});
export const reverseSchema = z.object({
  movement_id: z.string().uuid(),
  reason: z.string().trim().min(2, 'Conte o motivo do estorno.').max(200),
  idempotency_key: z.string().uuid().optional(),
});
export type MovementItemInput = z.input<typeof movementItemSchema>;
