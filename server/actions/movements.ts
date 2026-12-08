'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { batchSchema, movementSchema, reverseSchema } from '@/lib/validations/movement';
import { getAppContext } from '@/server/queries/context';
import type { ActionResult, MovementRow } from '@/types/domain';
import { fail, zodFail } from './helpers';

export interface MovementResult {
  id: string;
  balance_after: number;
  type: string;
}

/** Quem pode lançar: qualquer membro. O banco confere papel, assinatura e saldo (fonte da verdade). */
export async function registerMovement(input: unknown): Promise<ActionResult<MovementResult>> {
  await getAppContext();
  const parsed = movementSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('register_movement', {
    p_product_id: v.product_id,
    p_type: v.type,
    p_quantity: v.quantity,
    p_unit_value: v.unit_value ?? null,
    p_reason: v.reason ?? null,
    p_note: v.note ?? null,
    p_occurred_at: v.occurred_at ?? null,
    p_idempotency_key: v.idempotency_key,
  });
  if (error) return fail(error);
  revalidatePath('/app', 'layout');
  const row = data as unknown as MovementRow;
  return { ok: true, data: { id: row.id, balance_after: Number(row.balance_after), type: row.type } };
}

export async function registerBatch(input: unknown): Promise<ActionResult<{ count: number }>> {
  await getAppContext();
  const parsed = batchSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('register_batch_movements', {
    p_items: parsed.data.items.map((i) => ({
      product_id: i.product_id,
      type: i.type,
      quantity: i.quantity,
      unit_value: i.unit_value ?? null,
      reason: i.reason ?? null,
      note: i.note ?? null,
      occurred_at: i.occurred_at ?? null,
    })),
    p_idempotency_key: parsed.data.idempotency_key,
  });
  if (error) return fail(error);
  revalidatePath('/app', 'layout');
  return { ok: true, data: { count: Array.isArray(data) ? data.length : parsed.data.items.length } };
}

export async function reverseMovement(input: unknown): Promise<ActionResult<{ balance_after: number }>> {
  await getAppContext();
  const parsed = reverseSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('reverse_movement', {
    p_movement_id: parsed.data.movement_id,
    p_reason: parsed.data.reason,
    p_idempotency_key: parsed.data.idempotency_key ?? null,
  });
  if (error) return fail(error);
  revalidatePath('/app', 'layout');
  return { ok: true, data: { balance_after: Number((data as unknown as MovementRow).balance_after) }, message: 'Movimentação estornada.' };
}
