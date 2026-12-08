import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStripe, planFromPriceId } from '@/lib/stripe';

export const runtime = 'nodejs';

function mapStatus(s: Stripe.Subscription.Status): 'trialing' | 'active' | 'past_due' | 'canceled' {
  switch (s) {
    case 'trialing':
      return 'trialing';
    case 'active':
      return 'active';
    case 'past_due':
    case 'unpaid':
    case 'incomplete':
    case 'paused':
      return 'past_due';
    default:
      return 'canceled';
  }
}

async function syncSubscription(sub: Stripe.Subscription) {
  const admin = createAdminClient();
  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  let orgId = sub.metadata?.organization_id as string | undefined;
  if (!orgId) {
    const { data } = await admin.from('subscriptions').select('organization_id').eq('customer_id', customerId).maybeSingle();
    orgId = data?.organization_id as string | undefined;
  }
  if (!orgId) throw new Error(`Assinatura ${sub.id} sem organization_id`);

  const item = sub.items.data[0];
  const periodEnd = (item as unknown as { current_period_end?: number }).current_period_end
    ?? (sub as unknown as { current_period_end?: number }).current_period_end;
  const plan = planFromPriceId(item?.price?.id) ?? ((sub.metadata?.plan as 'essential' | 'team' | undefined) ?? 'essential');
  const status = mapStatus(sub.status);

  const patch: Record<string, unknown> = {
    provider: 'stripe',
    customer_id: customerId,
    subscription_id: sub.id,
    plan,
    status,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
  };
  if (sub.trial_end) patch.trial_ends_at = new Date(sub.trial_end * 1000).toISOString();
  const { error } = await admin.from('subscriptions').update(patch).eq('organization_id', orgId);
  if (error) throw error;
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get('stripe-signature');
  if (!secret || !signature) return NextResponse.json({ error: 'not configured' }, { status: 400 });

  const payload = await request.text(); // corpo bruto: necessário para verificar a assinatura
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(payload, signature, secret);
  } catch {
    return NextResponse.json({ error: 'invalid signature' }, { status: 400 });
  }

  const admin = createAdminClient();
  // idempotência: o mesmo evento nunca é processado duas vezes
  const { error: dup } = await admin.from('stripe_events').insert({ id: event.id, type: event.type });
  if (dup) {
    if (dup.code === '23505') return NextResponse.json({ received: true, duplicate: true });
    console.error('[stripe-webhook] falha ao registrar evento', event.id, dup.message);
    return NextResponse.json({ error: 'db' }, { status: 500 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const s = event.data.object as Stripe.Checkout.Session;
        if (s.mode === 'subscription' && s.subscription) {
          const subId = typeof s.subscription === 'string' ? s.subscription : s.subscription.id;
          await syncSubscription(await getStripe().subscriptions.retrieve(subId));
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        await syncSubscription(event.data.object as Stripe.Subscription);
        break;
      case 'invoice.payment_failed': {
        const inv = event.data.object as Stripe.Invoice;
        const customerId = typeof inv.customer === 'string' ? inv.customer : inv.customer?.id;
        if (customerId) await admin.from('subscriptions').update({ status: 'past_due' }).eq('customer_id', customerId);
        break;
      }
      default:
        break;
    }
  } catch (e) {
    console.error('[stripe-webhook] erro ao processar', event.id, event.type, e instanceof Error ? e.message : e);
    await admin.from('stripe_events').delete().eq('id', event.id); // permite o retry do Stripe
    return NextResponse.json({ error: 'processing' }, { status: 500 });
  }
  console.log('[stripe-webhook] ok', event.id, event.type);
  return NextResponse.json({ received: true });
}
