// Todos os textos de erro/sucesso da interface, em um só lugar. Voz: gerente de estoque tranquilo.

import { formatQuantity } from '@/lib/format';

export const msg = {
  genericError: 'Algo deu errado do nosso lado. Tente de novo em instantes.',
  forbidden: 'Você não tem permissão para fazer isso. Peça ao dono ou a um admin.',
  notAuthenticated: 'Sua sessão expirou. Entre de novo para continuar.',
  subscriptionInactive:
    'Seu período de teste terminou e a conta está em modo leitura. Assine para voltar a registrar movimentações.',
  productNotFound: 'Não encontramos esse produto. Atualize a página e tente de novo.',
  productArchived: 'Esse produto está arquivado. Desarquive para movimentar.',
  invalidQuantity: 'Informe uma quantidade maior que zero.',
  reasonRequired: 'Conte o motivo para a gente manter o histórico certinho.',
  noDifference: 'A contagem é igual ao saldo atual. Nada para ajustar.',
  dateTooOld: 'Só dá para lançar com data dos últimos 7 dias.',
  invalidDate: 'Essa data está no futuro. Use agora ou uma data passada.',
  alreadyReversed: 'Essa movimentação já foi estornada.',
  cannotReverseReversal: 'Um estorno não pode ser estornado. Lance uma nova movimentação.',
  stockReadOnly: 'O saldo só muda por movimentação. Use Entrada, Saída ou Ajuste.',
  planLimitProducts: (max: string) =>
    `Seu plano chegou ao limite de ${max} produtos. Arquive algum ou troque de plano.`,
  planLimitUsers: (max: string) => `Seu plano chegou ao limite de ${max} usuário(s). Troque de plano para convidar mais gente.`,
  alreadyMember: 'Essa pessoa já faz parte da equipe.',
  invalidEmail: 'Esse e-mail não parece certo. Confira e tente de novo.',
  invitationInvalid: 'Esse convite expirou ou já foi usado. Peça um novo a quem convidou.',
  invitationEmailMismatch: 'Esse convite foi enviado para outro e-mail. Entre com o e-mail convidado.',
  ownerMustTransfer: 'O dono só sai da empresa transferindo a propriedade para outra pessoa.',
  cannotChangeOwner: 'O papel do dono não pode ser alterado. Transfira a propriedade, se for o caso.',
  duplicateSku: 'Já existe um produto com esse SKU.',
  duplicateBarcode: 'Já existe um produto com esse código de barras.',
  productHasMovements: 'Esse produto já tem movimentações, então não pode ser excluído. Arquive para tirar da lista.',
  insufficient: (balance: string | null, unit: string | null) =>
    balance === null
      ? 'Não deu para registrar: o saldo não é suficiente. Quer ajustar a quantidade?'
      : `Não deu para registrar: só restam ${formatQuantity(balance, unit ?? undefined)}. Quer ajustar a quantidade?`,
  movementSaved: (kind: 'purchase' | 'sale' | 'loss' | 'adjustment', name: string, balance: string, unit: string) => {
    const label = { purchase: 'Entrada', sale: 'Saída', loss: 'Perda', adjustment: 'Ajuste' }[kind];
    return `${label} registrada. ${name} agora tem ${formatQuantity(balance, unit)}.`;
  },
  empty: {
    products: 'Nenhum produto ainda. Cadastre o primeiro ou importe uma planilha.',
    movements: 'Nada por aqui ainda. Registre sua primeira entrada ou saída.',
    restock: 'Tudo certo por aqui: nenhum produto precisa de reposição agora.',
    team: 'Só você por aqui. Convide alguém da equipe.',
  },
  alerts: (n: number) => (n === 1 ? '1 produto precisa de reposição.' : `${n} produtos precisam de reposição.`),
  trialLeft: (days: number) =>
    days <= 0
      ? 'Seu teste termina hoje. Seus dados continuam salvos quando você assinar.'
      : `Faltam ${days} ${days === 1 ? 'dia' : 'dias'} de teste. Seus dados continuam salvos quando você assinar.`,
  readOnlyBanner: 'Conta em modo leitura: você vê e exporta tudo, mas não registra movimentações. Assine para voltar.',
};

type PgLikeError = { message?: string; details?: string | null; hint?: string | null; code?: string } | null | undefined;

/** Converte erro do Postgres/RPC (códigos do banco) em mensagem amigável em português. */
export function friendlyError(error: PgLikeError): string {
  if (!error) return msg.genericError;
  const m = (error.message ?? '').trim();
  const key = m.replace(/^.*?:\s*/, '');
  if (m.startsWith('insufficient_stock')) return msg.insufficient(error.details ?? null, error.hint ?? null);
  if (m.startsWith('plan_limit_products')) return msg.planLimitProducts(error.details ?? '—');
  if (m.startsWith('plan_limit_users')) return msg.planLimitUsers(error.details ?? '—');
  const map: Record<string, string> = {
    not_authenticated: msg.notAuthenticated,
    forbidden: msg.forbidden,
    subscription_inactive: msg.subscriptionInactive,
    product_not_found: msg.productNotFound,
    product_archived: msg.productArchived,
    invalid_quantity: msg.invalidQuantity,
    reason_required: msg.reasonRequired,
    no_difference: msg.noDifference,
    date_too_old: msg.dateTooOld,
    invalid_date: msg.invalidDate,
    already_reversed: msg.alreadyReversed,
    cannot_reverse_reversal: msg.cannotReverseReversal,
    stock_is_read_only: msg.stockReadOnly,
    already_member: msg.alreadyMember,
    invalid_email: msg.invalidEmail,
    invitation_invalid: msg.invitationInvalid,
    invitation_email_mismatch: msg.invitationEmailMismatch,
    owner_must_transfer: msg.ownerMustTransfer,
    cannot_change_owner: msg.cannotChangeOwner,
  };
  if (map[m]) return map[m];
  if (map[key]) return map[key];
  if (error.code === '42501' || /row-level security|permission denied/i.test(m)) return msg.forbidden;
  if (error.code === '23505') {
    if (/sku/i.test(m)) return msg.duplicateSku;
    if (/barcode/i.test(m)) return msg.duplicateBarcode;
    return 'Já existe um registro com esses dados.';
  }
  if (error.code === '23503' && /stock_movements/.test(m)) return msg.productHasMovements;
  return msg.genericError;
}
