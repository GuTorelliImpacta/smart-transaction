import type { Metadata } from 'next';
import { WifiOff } from 'lucide-react';

export const metadata: Metadata = { title: 'Sem conexão', robots: { index: false } };

export default function Offline() {
  return (
    <main id="conteudo" className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      <WifiOff className="h-12 w-12 text-muted" strokeWidth={1.5} aria-hidden />
      <h1 className="text-2xl">Você está sem internet</h1>
      <p className="text-muted">Para manter o saldo sempre certo, os lançamentos precisam de conexão. Seus dados estão salvos. Volte quando a rede voltar.</p>
      <a href="/app" className="touch inline-flex items-center rounded-control bg-primary px-5 font-medium text-primary-fg">Tentar de novo</a>
    </main>
  );
}
