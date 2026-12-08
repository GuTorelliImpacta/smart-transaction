export type PlanId = 'trial' | 'essential' | 'team';
export type Interval = 'month' | 'year';

export const PLANS = {
  essential: {
    id: 'essential' as const,
    name: 'Essencial',
    audience: 'Negócio pequeno, 1 pessoa',
    month: 49,
    features: ['1 usuário', 'Até 300 produtos', 'Entradas, saídas e alertas', 'Importação por CSV'],
  },
  team: {
    id: 'team' as const,
    name: 'Equipe',
    audience: 'Loja com funcionários',
    month: 99,
    features: ['Até 5 usuários', 'Produtos ilimitados', 'Resumo diário por e-mail', 'Papéis e auditoria'],
  },
};

/** Anual = 10× a mensalidade (2 meses grátis). Os limites reais ficam na tabela plan_limits. */
export const yearlyPrice = (month: number) => month * 10;

export function stripePriceId(plan: 'essential' | 'team', interval: Interval): string | undefined {
  const key = `STRIPE_PRICE_${plan.toUpperCase()}_${interval.toUpperCase()}`;
  return process.env[key];
}
