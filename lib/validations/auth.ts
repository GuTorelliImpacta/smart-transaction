import { z } from 'zod';

const email = z.string().trim().toLowerCase().email('Esse e-mail não parece certo.');
const password = z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres.').max(72, 'Senha longa demais.');

export const loginSchema = z.object({ email, password: z.string().min(1, 'Digite sua senha.') });
export const signupSchema = z.object({
  full_name: z.string().trim().min(2, 'Como podemos te chamar?').max(120),
  email,
  password,
  accept_terms: z.literal(true, { error: 'Aceite os termos para continuar.' }),
});
export const recoverSchema = z.object({ email });
export const resetPasswordSchema = z.object({ password });

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
