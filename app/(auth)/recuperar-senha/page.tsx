import type { Metadata } from 'next';
import { RecoverForm } from '@/components/auth/forms';

export const metadata: Metadata = { title: 'Recuperar senha', robots: { index: false } };
export default function Page() {
  return <RecoverForm />;
}
