import 'server-only';
import { headers } from 'next/headers';
import type { ZodError } from 'zod';
import type { ActionResult } from '@/types/domain';
import { friendlyError, msg } from '@/lib/messages';

export function fail(error: Parameters<typeof friendlyError>[0]): ActionResult<never> {
  return { ok: false, error: friendlyError(error) };
}

export function zodFail(error: ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_';
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  const first = Object.values(fieldErrors)[0] ?? msg.genericError;
  return { ok: false, error: first, fieldErrors };
}

export async function getOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export { safeNext } from './helpers-safe';
