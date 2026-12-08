import type { Metadata } from 'next';
import { SignupForm } from '@/components/auth/forms';

export const metadata: Metadata = { title: 'Criar conta' };
export default function Page() {
  return <SignupForm />;
}
