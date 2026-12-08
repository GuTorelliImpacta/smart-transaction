'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Copy, Mail, MoreHorizontal, RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Field, Input, Select } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { formatDate } from '@/lib/format';
import { changeMemberRole, inviteMember, removeMember, resendInvitation, revokeInvitation, transferOwnership } from '@/server/actions/team';
import type { InvitationRow, Member, MemberRole } from '@/types/domain';

const ROLE_LABEL: Record<MemberRole, string> = { owner: 'Dono', admin: 'Admin', operator: 'Operador' };

export function TeamPanel({ members, invitations, me, myRole, tz, limit }: { members: Member[]; invitations: InvitationRow[]; me: string; myRole: MemberRole; tz: string; limit: number | null }) {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = React.useState('');
  const [role, setRole] = React.useState<'admin' | 'operator'>('operator');
  const [busy, setBusy] = React.useState(false);
  const [link, setLink] = React.useState<string | null>(null);
  const [remove, setRemove] = React.useState<Member | null>(null);
  const [transfer, setTransfer] = React.useState<Member | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [menu, setMenu] = React.useState<string | null>(null);
  const used = members.length + invitations.length;

  const run = async (p: Promise<{ ok: boolean; error?: string; message?: string }>) => {
    const r = await p;
    toast(r.ok ? { title: r.message ?? 'Pronto.' } : { title: r.error ?? 'Erro', kind: 'error' });
    router.refresh();
  };
  const afterInvite = (r: Awaited<ReturnType<typeof inviteMember>>) => {
    if (!r.ok) return setError(r.error);
    setLink(r.data.link);
    toast({ title: r.data.emailSent ? 'Convite enviado por e-mail.' : 'Convite criado. Copie o link e mande por WhatsApp.' });
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader><CardTitle>Convidar pessoa</CardTitle>{limit !== null && <span className="text-sm text-muted">{used} de {limit} vagas</span>}</CardHeader>
        <CardBody>
          <form className="grid gap-3 sm:grid-cols-[1fr_auto_auto]" onSubmit={async (e) => {
            e.preventDefault(); setBusy(true); setError(null); setLink(null);
            afterInvite(await inviteMember({ email, role })); setBusy(false); setEmail('');
          }}>
            <Field label="E-mail" htmlFor="inv-email"><Input id="inv-email" type="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="pessoa@email.com" /></Field>
            <Field label="Papel" htmlFor="inv-role"><Select id="inv-role" value={role} onChange={(e) => setRole(e.target.value as 'admin' | 'operator')}><option value="operator">Operador</option><option value="admin">Admin</option></Select></Field>
            <div className="flex items-end"><Button type="submit" loading={busy} className="w-full"><Mail className="h-4 w-4" aria-hidden />Convidar</Button></div>
          </form>
          <p className="mt-2 text-sm text-muted">Operador registra entradas, saídas e perdas, e não vê custos. Admin também cadastra produtos, ajusta, estorna e convida.</p>
          {error && <p role="alert" className="mt-3 rounded-control bg-loss-bg px-3 py-2 text-sm text-loss">{error}</p>}
          {link && (
            <div className="mt-3 flex items-center gap-2 rounded-control bg-surface-2 p-2 text-sm"><code className="min-w-0 flex-1 truncate px-1">{link}</code>
              <Button size="sm" variant="outline" onClick={async () => { await navigator.clipboard.writeText(link); toast({ title: 'Link copiado.' }); }}><Copy className="h-4 w-4" aria-hidden />Copiar</Button></div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader><CardTitle>Equipe ({members.length})</CardTitle></CardHeader>
        <CardBody className="pt-2">
          <ul className="divide-y divide-border">
            {members.map((m) => (
              <li key={m.user_id} className="relative flex min-h-[56px] items-center justify-between gap-3 py-2">
                <div className="min-w-0"><p className="truncate font-medium">{m.full_name || m.email}{m.user_id === me && <span className="ml-2 text-xs text-muted">(você)</span>}</p><p className="truncate text-sm text-muted">{m.email}</p></div>
                <div className="flex items-center gap-2">
                  {m.role === 'owner' || m.user_id === me ? <span className="rounded-full bg-surface-2 px-2.5 py-1 text-sm font-medium">{ROLE_LABEL[m.role]}</span> : (
                    <Select aria-label={`Papel de ${m.full_name ?? m.email}`} className="h-10 w-auto min-w-[120px]" value={m.role} onChange={(e) => run(changeMemberRole(m.user_id, e.target.value as MemberRole))}>
                      <option value="admin">Admin</option><option value="operator">Operador</option>
                    </Select>
                  )}
                  {m.role !== 'owner' && (
                    <div className="relative"><button className="touch grid place-items-center rounded-control text-muted hover:bg-surface-2" aria-label={`Ações para ${m.full_name ?? m.email}`} onClick={() => setMenu(menu === m.user_id ? null : m.user_id)}><MoreHorizontal className="h-5 w-5" /></button>
                      {menu === m.user_id && (
                        <div className="absolute right-0 top-full z-20 w-56 rounded-card border border-border bg-surface p-1 shadow-[var(--shadow-card)]">
                          {myRole === 'owner' && m.user_id !== me && <button className="flex h-11 w-full items-center rounded-control px-3 text-left hover:bg-surface-2" onClick={() => { setMenu(null); setTransfer(m); }}>Transferir propriedade</button>}
                          <button className="flex h-11 w-full items-center rounded-control px-3 text-left text-loss hover:bg-surface-2" onClick={() => { setMenu(null); setRemove(m); }}>Remover da equipe</button>
                        </div>)}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>

      {invitations.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Convites pendentes</CardTitle></CardHeader>
          <CardBody className="pt-2"><ul className="divide-y divide-border">
            {invitations.map((i) => (
              <li key={i.id} className="flex min-h-[56px] items-center justify-between gap-3 py-2">
                <div className="min-w-0"><p className="truncate font-medium">{i.email}</p><p className="text-sm text-muted">{ROLE_LABEL[i.role]} · {new Date(i.expires_at) < new Date() ? 'expirado' : `vale até ${formatDate(i.expires_at, tz)}`}</p></div>
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" onClick={async () => { const r = await resendInvitation(i.id); if (r.ok) { setLink(r.data.link); toast({ title: r.data.emailSent ? 'Convite reenviado.' : 'Novo link gerado. Copie e envie.' }); router.refresh(); } else toast({ title: r.error, kind: 'error' }); }}><RefreshCw className="h-4 w-4" aria-hidden />Reenviar</Button>
                  <Button size="sm" variant="ghost" aria-label={`Revogar convite de ${i.email}`} onClick={() => run(revokeInvitation(i.id))}><X className="h-4 w-4" aria-hidden /></Button>
                </div>
              </li>
            ))}
          </ul></CardBody>
        </Card>
      )}

      <ConfirmDialog open={!!remove} onClose={() => setRemove(null)} title="Remover da equipe?" confirmLabel="Remover"
        description={<><strong>{remove?.full_name ?? remove?.email}</strong> perde o acesso a esta empresa. O que a pessoa lançou continua no histórico.</>}
        onConfirm={async () => { await run(removeMember(remove!.user_id)); setRemove(null); }} />
      <ConfirmDialog open={!!transfer} onClose={() => setTransfer(null)} title="Transferir a propriedade?" confirmLabel="Transferir" danger
        description={<>Você passa a ser admin e <strong>{transfer?.full_name ?? transfer?.email}</strong> vira dono, com acesso à assinatura e aos dados da empresa. Só o novo dono pode desfazer.</>}
        onConfirm={async () => { await run(transferOwnership(transfer!.user_id)); setTransfer(null); }} />
    </div>
  );
}
