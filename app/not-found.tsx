import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { EmptyIllustration } from '@/components/ui/empty-state';

export default function NotFound() {
  return (
    <main id="conteudo" className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      <EmptyIllustration />
      <h1 className="text-2xl">Não achamos essa página</h1>
      <p className="text-muted">O endereço pode ter mudado ou o item foi removido. Volte para o início e continue de lá.</p>
      <Link href="/app" className={buttonVariants({})}>Ir para o início</Link>
    </main>
  );
}
