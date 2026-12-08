import Link from 'next/link';
import { Logo } from '@/components/ui/logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh md:grid-cols-[1fr_minmax(420px,520px)]">
      <aside className="relative hidden overflow-hidden bg-brand-900 p-12 text-white md:flex md:flex-col md:justify-between">
        <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-signature opacity-30 blur-3xl" />
        <Link href="/"><Logo light /></Link>
        <div className="relative max-w-md">
          <h2 className="text-4xl leading-[1.1] text-white">Pare de adivinhar o que tem na prateleira.</h2>
          <p className="mt-4 text-lg text-white/70">Registre entradas e saídas em segundos, pelo celular, e saiba na hora o que repor.</p>
        </div>
        <p className="relative text-sm text-white/50">14 dias grátis · sem cartão · pronto em 5 minutos</p>
      </aside>
      <main id="conteudo" className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <Link href="/" className="mb-8 md:hidden"><Logo /></Link>
        <div className="mx-auto w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
