'use client';

import * as React from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { loginSchema, recoverSchema, resetPasswordSchema, signupSchema } from '@/lib/validations/auth';
import { login, requestPasswordReset, signInWithGoogle, signup, updatePassword } from '@/server/actions/auth';

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return <p role="alert" className="rounded-control bg-loss-bg px-3 py-2 text-sm text-loss">{message}</p>;
}

export function GoogleButton({ next }: { next?: string }) {
  return (
    <form action={signInWithGoogle.bind(null, next)}>
      <Button type="submit" variant="outline" className="w-full">
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
          <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.3 12 2.3 6.9 2.3 2.8 6.4 2.8 11.5S6.9 20.7 12 20.7c5.2 0 8.7-3.7 8.7-8.8 0-.6-.1-1-.1-1.5H12Z" />
        </svg>
        Continuar com Google
      </Button>
    </form>
  );
}

export function LoginForm({ next, error }: { next?: string; error?: string }) {
  const [serverError, setServerError] = React.useState<string | null>(
    error === 'link' ? 'Esse link expirou. Peça um novo e-mail ou entre com sua senha.' : error === 'google' ? 'Não deu para entrar com o Google. Tente de novo.' : null,
  );
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.input<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl">Entrar</h1>
        <p className="mt-1 text-muted">Bom te ver de novo. Seu estoque está esperando.</p>
      </div>
      <GoogleButton next={next} />
      <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-border" />ou com e-mail<span className="h-px flex-1 bg-border" /></div>
      <form
        className="space-y-4"
        noValidate
        onSubmit={handleSubmit(async (values) => {
          setServerError(null);
          const res = await login(values, next);
          if (res && !res.ok) setServerError(res.error);
        })}
      >
        <Field label="E-mail" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...register('email')} />
        </Field>
        <Field label="Senha" htmlFor="password" error={errors.password?.message}>
          <Input id="password" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register('password')} />
        </Field>
        <FormError message={serverError} />
        <Button type="submit" className="w-full" loading={isSubmitting}>Entrar</Button>
      </form>
      <div className="flex justify-between text-sm">
        <Link href="/recuperar-senha" className="text-link hover:underline">Esqueci a senha</Link>
        <Link href="/cadastro" className="text-link hover:underline">Criar conta grátis</Link>
      </div>
    </div>
  );
}

export function SignupForm() {
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState<string | null>(null);
  const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm<z.input<typeof signupSchema>>({ resolver: zodResolver(signupSchema) });

  if (sent)
    return (
      <div className="space-y-3 text-center">
        <h1 className="text-2xl">Confirme seu e-mail</h1>
        <p className="text-muted">Enviamos um link para <strong className="text-text">{sent}</strong>. Clique nele para ativar a conta e começar seus 14 dias grátis.</p>
        <Link href="/login" className="text-link hover:underline">Já confirmei, quero entrar</Link>
      </div>
    );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl">Teste 14 dias grátis</h1>
        <p className="mt-1 text-muted">Sem cartão. Pronto em 5 minutos.</p>
      </div>
      <GoogleButton />
      <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-border" />ou com e-mail<span className="h-px flex-1 bg-border" /></div>
      <form
        className="space-y-4"
        noValidate
        onSubmit={handleSubmit(async (values) => {
          setServerError(null);
          const res = await signup(values);
          if (!res.ok) return setServerError(res.error);
          if (res.data.needsConfirmation) setSent(getValues('email'));
          else window.location.assign('/onboarding');
        })}
      >
        <Field label="Seu nome" htmlFor="full_name" error={errors.full_name?.message}>
          <Input id="full_name" autoComplete="name" aria-invalid={!!errors.full_name} {...register('full_name')} />
        </Field>
        <Field label="E-mail" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...register('email')} />
        </Field>
        <Field label="Senha" htmlFor="password" hint="Pelo menos 8 caracteres." error={errors.password?.message}>
          <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register('password')} />
        </Field>
        <div>
          <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[var(--primary)]" {...register('accept_terms')} />
            <span>Li e aceito os <Link href="/termos" target="_blank" className="text-link underline">termos de uso</Link> e a <Link href="/privacidade" target="_blank" className="text-link underline">política de privacidade</Link>.</span>
          </label>
          {errors.accept_terms && <p role="alert" className="mt-1 text-sm text-loss">{errors.accept_terms.message}</p>}
        </div>
        <FormError message={serverError} />
        <Button type="submit" className="w-full" loading={isSubmitting}>Criar conta</Button>
      </form>
      <p className="text-sm text-muted">Já tem conta? <Link href="/login" className="text-link hover:underline">Entrar</Link></p>
    </div>
  );
}

export function RecoverForm() {
  const [done, setDone] = React.useState<string | null>(null);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.input<typeof recoverSchema>>({ resolver: zodResolver(recoverSchema) });
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl">Recuperar senha</h1>
        <p className="mt-1 text-muted">Digite seu e-mail e enviamos um link para criar uma nova senha.</p>
      </div>
      {done ? (
        <p role="status" className="rounded-control bg-ok-bg px-3 py-2 text-ok">{done}</p>
      ) : (
        <form className="space-y-4" noValidate onSubmit={handleSubmit(async (v) => {
          const res = await requestPasswordReset(v);
          if (res.ok) setDone(res.message ?? 'Enviado.'); else setServerError(res.error);
        })}>
          <Field label="E-mail" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" inputMode="email" {...register('email')} />
          </Field>
          <FormError message={serverError} />
          <Button type="submit" className="w-full" loading={isSubmitting}>Enviar link</Button>
        </form>
      )}
      <Link href="/login" className="text-sm text-link hover:underline">Voltar para o login</Link>
    </div>
  );
}

export function NewPasswordForm() {
  const [serverError, setServerError] = React.useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.input<typeof resetPasswordSchema>>({ resolver: zodResolver(resetPasswordSchema) });
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl">Crie uma nova senha</h1>
        <p className="mt-1 text-muted">Escolha uma senha que você ainda não usou por aí.</p>
      </div>
      <form className="space-y-4" noValidate onSubmit={handleSubmit(async (v) => {
        const res = await updatePassword(v);
        if (res && !res.ok) setServerError(res.error);
      })}>
        <Field label="Nova senha" htmlFor="password" hint="Pelo menos 8 caracteres." error={errors.password?.message}>
          <Input id="password" type="password" autoComplete="new-password" {...register('password')} />
        </Field>
        <FormError message={serverError} />
        <Button type="submit" className="w-full" loading={isSubmitting}>Salvar senha</Button>
      </form>
    </div>
  );
}
