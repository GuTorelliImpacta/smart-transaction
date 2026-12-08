import { z } from 'zod';

export const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email('Esse e-mail não parece certo.'),
  role: z.enum(['admin', 'operator'], { error: 'Escolha o papel.' }),
});
