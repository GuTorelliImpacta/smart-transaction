import { describe, expect, it } from 'vitest';
import { signupSchema } from '@/lib/validations/auth';

const base = { full_name: 'Maria Souza', email: 'maria@exemplo.com', password: 'senha-forte-1' };

describe('signupSchema', () => {
  it('aceita quando o checkbox de termos vem marcado (boolean do React Hook Form)', () => {
    expect(signupSchema.safeParse({ ...base, accept_terms: true }).success).toBe(true);
  });
  it('recusa sem aceitar os termos', () => {
    expect(signupSchema.safeParse({ ...base, accept_terms: false }).success).toBe(false);
    expect(signupSchema.safeParse(base).success).toBe(false);
  });
});
