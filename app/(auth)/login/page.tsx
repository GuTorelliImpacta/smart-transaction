import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/forms';
import { safeNext } from '@/server/actions/helpers-safe';

export const metadata: Metadata = { title: 'Entrar', robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  return <LoginForm next={sp.next ? safeNext(sp.next) : undefined} error={sp.error} />;
}
