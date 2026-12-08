import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AcceptInvitation } from '@/components/team/accept-invitation';
import { Logo } from '@/components/ui/logo';
import { buttonVariants } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Convite', robots: { index: false } };

const ROLE: Record<string, string> = { admin: 'admin', operator: 'operador' };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/login?next=${encodeURIComponent(`/convite/${token}`)}`);

  const { data } = await supabase.rpc('get_invitation', { p_token: token });
  const inv = (data as { organization_name: string; email: string; role: string; status: string }[] | null)?.[0];
  const mismatch = inv && inv.email.toLowerCase() !== (auth.user.email ?? '').toLowerCase();

  return (
    <main id="conteudo" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-10 text-center">
      <Logo className="mx-auto" />
      {!inv || inv.status !== 'pending' ? (
        <>
          <h1 className="text-2xl">{inv?.status === 'accepted' ? 'Esse convite já foi aceito' : 'Esse convite não vale mais'}</h1>
          <p className="text-muted">Ele expirou, foi revogado ou já foi usado. Peça um novo convite a quem te chamou.</p>
          <Link href="/app" className={buttonVariants({})}>Ir para o app</Link>
        </>
      ) : mismatch ? (
        <>
          <h1 className="text-2xl">Convite para outro e-mail</h1>
          <p className="text-muted">Esse convite foi enviado para <strong className="text-text">{inv.email}</strong>, mas você está logado como {auth.user.email}. Saia e entre com o e-mail convidado.</p>
          <Link href="/login" className={buttonVariants({ variant: 'outline' })}>Trocar de conta</Link>
        </>
      ) : (
        <>
          <h1 className="text-2xl">Você foi convidado para <span className="text-signature">{inv.organization_name}</span></h1>
          <p className="text-muted">Você entra como <strong className="text-text">{ROLE[inv.role]}</strong>. Dá para registrar entradas e saídas do estoque pelo celular.</p>
          <AcceptInvitation token={token} />
        </>
      )}
    </main>
  );
}
