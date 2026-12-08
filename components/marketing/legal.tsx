import Link from 'next/link';
import { Logo } from '@/components/ui/logo';

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main id="conteudo" className="mx-auto max-w-2xl px-5 py-10">
      <Link href="/"><Logo /></Link>
      <h1 className="mt-8 text-3xl">{title}</h1>
      <p className="mt-1 text-sm text-muted">Atualizado em {updated}</p>
      <div className="mt-6 space-y-4 leading-relaxed [&_h2]:mt-8 [&_h2]:text-xl [&_ul]:list-disc [&_ul]:pl-6 [&_li]:mt-1">{children}</div>
      <p className="mt-10 rounded-control bg-low-bg px-3 py-2 text-sm text-low">Modelo inicial para o período de pilotos. Antes do lançamento público, revise este texto com um advogado e preencha razão social e CNPJ da operadora.</p>
    </main>
  );
}
