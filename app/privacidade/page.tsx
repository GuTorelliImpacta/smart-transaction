import type { Metadata } from 'next';
import { LegalPage } from '@/components/marketing/legal';

export const metadata: Metadata = { title: 'Política de privacidade' };

export default function Privacy() {
  return (
    <LegalPage title="Política de privacidade" updated="08/12/2026">
      <p>Tratamos dados conforme a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).</p>
      <h2>Quais dados coletamos</h2>
      <ul><li>Conta: nome, e-mail e senha (guardada com hash, nunca em texto).</li><li>Empresa: nome, segmento, telefone, cidade, CNPJ/CPF opcional.</li><li>Operação: produtos, imagens e movimentações de estoque, com o usuário e o horário de cada lançamento.</li><li>Cobrança: processada pelo Stripe; não armazenamos dados de cartão.</li></ul>
      <h2>Para que usamos</h2><p>Para prestar o serviço, enviar convites e alertas de reposição, cobrar a assinatura e manter a segurança. Não vendemos seus dados.</p>
      <h2>Isolamento entre empresas</h2><p>Cada empresa só acessa os próprios dados; a regra é aplicada no banco de dados (Row Level Security) e testada continuamente. Operadores não têm acesso aos custos.</p>
      <h2>Seus direitos</h2><p>O dono da empresa pode exportar todos os dados em JSON e excluir a empresa em Configurações. Para outros pedidos (acesso, correção, eliminação de dados pessoais), escreva para o contato abaixo.</p>
      <h2>Compartilhamento</h2><p>Operadores de infraestrutura: Supabase (banco e autenticação), Vercel (hospedagem), Stripe (pagamentos), Resend (e-mail) e Sentry (monitoramento de erros, sem dados pessoais).</p>
      <h2>Retenção</h2><p>Mantemos os dados enquanto a conta existir. Ao excluir a empresa, os dados são apagados de forma definitiva.</p>
    </LegalPage>
  );
}
