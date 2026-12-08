'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { stripePriceId, type Interval } from '@/lib/plans';
import { getStripe, isStripeConfigured } from '@/lib/stripe';
import { requireOwner } from '@/server/queries/context';
import type { ActionResult } from '@/types/domain';
import { getOrigin } from './helpers';

export async function startCheckout(plan: 'essential' | 'team', interval: Interval): Promise<ActionResult> {
  const ctx = await requireOwner();
  if (!isStripeConfigured()) return { ok: false, error: 'Os pagamentos ainda não estão ativos neste ambiente.' };
  const price = stripePriceId(plan, interval);
  if (!price) return { ok: false, error: 'Esse plano ainda não está disponível. Fale com o suporte.' };

  const stripe = getStripe();
  const admin = createAdminClient();
  const supabase = await createClient();
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('customer_id, trial_ends_at, status')
    .eq('organization_id', ctx.org.id)
    .single();

  let customerId = (sub?.customer_id as string | null) ?? null;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: ctx.user.email,
      name: ctx.org.name,
      metadata: { organization_id: ctx.org.id },
    });
    customerId = customer.id;
    await admin.from('subscriptions').update({ customer_id: customerId }).eq('organization_id', ctx.org.id);
  }

  // Quem assina durante o trial não perde os dias restantes (Stripe exige ≥ 48h à frente).
  const trialEnd = sub?.trial_ends_at ? Math.floor(new Date(sub.trial_ends_at as string).getTime() / 1000) : 0;
  const keepTrial = sub?.status === 'trialing' && trialEnd > Math.floor(Date.now() / 1000) + 3 * 86400;

  const origin = await getOrigin();
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price, quantity: 1 }],
    client_reference_id: ctx.org.id,
    metadata: { organization_id: ctx.org.id, plan },
    subscription_data: {
      metadata: { organization_id: ctx.org.id, plan },
      ...(keepTrial ? { trial_end: trialEnd } : {}),
    },
    allow_promotion_codes: true,
    locale: 'pt-BR',
    success_url: `${origin}/app/assinatura?ok=1`,
    cancel_url: `${origin}/app/assinatura`,
  });
  if (!session.url) return { ok: false, error: 'Não deu para abrir o pagamento. Tente de novo.' };
  redirect(session.url);
}

export async function openPortal(): Promise<ActionResult> {
  const ctx = await requireOwner();
  if (!isStripeConfigured()) return { ok: false, error: 'Os pagamentos ainda não estão ativos neste ambiente.' };
  const supabase = await createClient();
  const { data: sub } = await supabase.from('subscriptions').select('customer_id').eq('organization_id', ctx.org.id).single();
  if (!sub?.customer_id) return { ok: false, error: 'Você ainda não tem uma assinatura para gerenciar.' };
  const session = await getStripe().billingPortal.sessions.create({
    customer: sub.customer_id as string,
    return_url: `${await getOrigin()}/app/assinatura`,
  });
  redirect(session.url);
}
