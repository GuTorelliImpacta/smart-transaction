'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { loginSchema, recoverSchema, resetPasswordSchema, signupSchema } from '@/lib/validations/auth';
import type { ActionResult } from '@/types/domain';
import { fail, getOrigin, safeNext, zodFail } from './helpers';

export async function login(input: unknown, next?: string): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (/email not confirmed/i.test(error.message))
      return { ok: false, error: 'Falta confirmar seu e-mail. Abra a mensagem que enviamos e clique no link.' };
    return { ok: false, error: 'E-mail ou senha incorretos. Confira e tente de novo.' };
  }
  redirect(safeNext(next));
}

export async function signup(input: unknown): Promise<ActionResult<{ needsConfirmation: boolean }>> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const supabase = await createClient();
  const origin = await getOrigin();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.full_name, accepted_terms_at: new Date().toISOString() },
      emailRedirectTo: `${origin}/auth/callback?next=/onboarding`,
    },
  });
  if (error) {
    if (/already registered|already been registered/i.test(error.message))
      return { ok: false, error: 'Esse e-mail já tem conta. Entre ou recupere a senha.' };
    return fail(error);
  }
  return { ok: true, data: { needsConfirmation: !data.session } };
}

export async function signInWithGoogle(next?: string) {
  const supabase = await createClient();
  const origin = await getOrigin();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext(next, '/app'))}` },
  });
  if (error || !data.url) redirect('/login?error=google');
  redirect(data.url);
}

export async function requestPasswordReset(input: unknown): Promise<ActionResult> {
  const parsed = recoverSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const supabase = await createClient();
  const origin = await getOrigin();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=/recuperar-senha/nova`,
  });
  // Resposta igual para e-mail existente ou não: não revela quem tem conta.
  return { ok: true, data: undefined, message: 'Se esse e-mail tiver conta, enviamos o link para criar uma nova senha.' };
}

export async function updatePassword(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: 'Não deu para trocar a senha. Peça um novo link e tente de novo.' };
  redirect('/app');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
