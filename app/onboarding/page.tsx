import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { OnboardingForm } from '@/components/auth/onboarding-form';
import { Logo } from '@/components/ui/logo';
import { getUserContext } from '@/server/queries/context';

export const metadata: Metadata = { title: 'Criar sua empresa', robots: { index: false } };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ nova?: string }> }) {
  const sp = await searchParams;
  const ctx = await getUserContext();
  if (!ctx) redirect('/login');
  if (ctx.organizations.length > 0 && !sp.nova) redirect('/app');
  return (
    <main id="conteudo" className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-8">
      <Logo className="mb-8" />
      <OnboardingForm firstName={(ctx.profile.full_name ?? '').split(' ')[0]} />
    </main>
  );
}
