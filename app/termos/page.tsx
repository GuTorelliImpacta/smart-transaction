import type { Metadata } from 'next';
import { LegalPage } from '@/components/marketing/legal';

export const metadata: Metadata = { title: 'Termos de uso' };

export default function Terms() {
  return (
    <LegalPage title="Termos de uso" updated="08/12/2026">
      <p>Estes termos valem para o uso do Smart Transaction, plataforma de controle de estoque por assinatura. Ao criar a conta, você concorda com eles.</p>
      <h2>1. O serviço</h2><p>Você cadastra produtos e registra entradas, saídas, perdas e ajustes. O sistema calcula saldo, valor em estoque e alertas de reposição.</p>
      <h2>2. Conta e equipe</h2><p>Você é responsável pelos acessos que concede. Cada empresa tem um único dono; ele define os papéis (admin e operador) de quem convida.</p>
      <h2>3. Teste e assinatura</h2><p>Todo novo cadastro tem 14 dias de teste, sem cartão. Depois do teste, ou se um pagamento falhar por mais de 7 dias, a conta passa para modo leitura: você continua vendo e exportando tudo, mas não registra novas movimentações. Não apagamos dados por falta de pagamento.</p>
      <h2>4. Seus dados</h2><p>Os dados da empresa são seus. Você pode exportá-los ou excluí-los a qualquer momento nas Configurações.</p>
      <h2>5. Registro imutável</h2><p>Movimentações não são editadas nem apagadas; correções são feitas por estorno, preservando o histórico para auditoria.</p>
      <h2>6. Cancelamento</h2><p>Você cancela quando quiser pelo portal de assinatura. A cobrança para no fim do período já pago.</p>
      <h2>7. Responsabilidades</h2><p>O Smart Transaction é uma ferramenta de controle gerencial e não substitui obrigações fiscais ou contábeis da sua empresa.</p>
    </LegalPage>
  );
}
