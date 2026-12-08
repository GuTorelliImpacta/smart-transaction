'use client';

import * as React from 'react';
import * as Sentry from '@sentry/nextjs';
import { Button } from '@/components/ui/button';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => { Sentry.captureException(error); }, [error]);
  return (
    <main id="conteudo" className="mx-auto flex min-h-[60dvh] max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl">Algo deu errado do nosso lado</h1>
      <p className="text-muted">Seus dados estão seguros. Tente de novo; se continuar, avise a gente e informe o código {error.digest ?? 'sem código'}.</p>
      <Button onClick={reset}>Tentar de novo</Button>
    </main>
  );
}
