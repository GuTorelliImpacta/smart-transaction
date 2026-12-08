'use client';

import * as React from 'react';
import { motion } from 'motion/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { SEGMENTS, UFS, organizationSchema } from '@/lib/validations/organization';
import { createOrganization } from '@/server/actions/organization';

type FormIn = z.input<typeof organizationSchema>;

export function OnboardingForm({ firstName }: { firstName: string }) {
  const [step, setStep] = React.useState<1 | 2>(1);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const { register, handleSubmit, trigger, formState: { errors, isSubmitting } } = useForm<FormIn>({
    resolver: zodResolver(organizationSchema),
    defaultValues: { name: '', segment: undefined, phone: '', city: '', state: '', document: '' },
  });

  return (
    <div className="space-y-6">
      <div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={2} aria-valuenow={step} aria-label={`Passo ${step} de 2`}>
          <motion.div className="h-full rounded-full bg-signature" initial={false} animate={{ width: step === 1 ? '50%' : '100%' }} transition={{ duration: 0.4 }} />
        </div>
        <p className="mt-2 text-sm text-muted">Passo {step} de 2</p>
      </div>
      <div>
        <h1 className="text-2xl">{step === 1 ? `${firstName ? `Oi, ${firstName}! ` : ''}Como se chama seu negócio?` : 'Só mais alguns dados'}</h1>
        <p className="mt-1 text-muted">
          {step === 1 ? 'Com o segmento, já deixamos categorias sugeridas prontas para você.' : 'Opcional, mas ajuda a deixar tudo com a cara da sua empresa.'}
        </p>
      </div>
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit(async (v) => {
          setServerError(null);
          const res = await createOrganization(v);
          if (res && !res.ok) setServerError(res.error);
        })}
      >
        <div className={step === 1 ? 'space-y-4' : 'hidden'}>
          <Field label="Nome fantasia" htmlFor="name" error={errors.name?.message}>
            <Input id="name" autoComplete="organization" aria-invalid={!!errors.name} {...register('name')} />
          </Field>
          <Field label="Segmento" htmlFor="segment" error={errors.segment?.message}>
            <Select id="segment" defaultValue="" aria-invalid={!!errors.segment} {...register('segment')}>
              <option value="" disabled>Escolha o que mais se parece com você</option>
              {SEGMENTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
          </Field>
          <Button type="button" className="w-full" onClick={async () => { if (await trigger(['name', 'segment'])) setStep(2); }}>Continuar</Button>
        </div>
        <div className={step === 2 ? 'space-y-4' : 'hidden'}>
          <Field label="Telefone / WhatsApp" htmlFor="phone" error={errors.phone?.message}>
            <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" {...register('phone')} />
          </Field>
          <div className="grid grid-cols-[1fr_96px] gap-3">
            <Field label="Cidade" htmlFor="city" error={errors.city?.message}>
              <Input id="city" autoComplete="address-level2" {...register('city')} />
            </Field>
            <Field label="UF" htmlFor="state" error={errors.state?.message}>
              <Select id="state" defaultValue="" {...register('state')}>
                <option value="">—</option>
                {UFS.map((u) => <option key={u}>{u}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="CNPJ ou CPF (opcional)" htmlFor="document" error={errors.document?.message}>
            <Input id="document" inputMode="numeric" {...register('document')} />
          </Field>
          {serverError && <p role="alert" className="rounded-control bg-loss-bg px-3 py-2 text-sm text-loss">{serverError}</p>}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>Voltar</Button>
            <Button type="submit" className="flex-1" loading={isSubmitting}>Começar meu teste grátis</Button>
          </div>
          <p className="text-center text-sm text-muted">14 dias grátis, sem cartão.</p>
        </div>
      </form>
    </div>
  );
}
