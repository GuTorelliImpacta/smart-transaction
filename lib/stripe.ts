import 'server-only';
import Stripe from 'stripe';

let client: Stripe | null = null;

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY não configurada');
  client ??= new Stripe(key);
  return client;
}

export const isStripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);

/** price id → plano interno (as variáveis ficam no .env). */
export function planFromPriceId(priceId: string | undefined | null): 'essential' | 'team' | null {
  if (!priceId) return null;
  const e = process.env;
  if (priceId === e.STRIPE_PRICE_ESSENTIAL_MONTH || priceId === e.STRIPE_PRICE_ESSENTIAL_YEAR) return 'essential';
  if (priceId === e.STRIPE_PRICE_TEAM_MONTH || priceId === e.STRIPE_PRICE_TEAM_YEAR) return 'team';
  return null;
}
