import type { Metadata } from 'next';
import { NewPasswordForm } from '@/components/auth/forms';

export const metadata: Metadata = { title: 'Nova senha', robots: { index: false } };
export default function Page() {
  return <NewPasswordForm />;
}
