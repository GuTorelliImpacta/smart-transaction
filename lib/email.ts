import 'server-only';
import { Resend } from 'resend';

const FROM = process.env.EMAIL_FROM ?? 'Smart Transaction <no-reply@example.com>';

export async function sendEmail(opts: { to: string | string[]; subject: string; html: string }): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const resend = new Resend(key);
  const { error } = await resend.emails.send({ from: FROM, to: opts.to, subject: opts.subject, html: opts.html });
  return !error;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function layout(title: string, body: string): string {
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#F7F8FC;font-family:Inter,Arial,sans-serif;color:#0E1530">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="520" style="max-width:100%;background:#fff;border:1px solid #E4E7F0;border-radius:16px;padding:32px">
<tr><td><div style="font-weight:700;font-size:18px;letter-spacing:-.02em;color:#1F3FAE">smart <span style="font-weight:400">transaction</span></div>
<h1 style="font-size:22px;margin:24px 0 8px">${esc(title)}</h1>${body}</td></tr></table>
<p style="color:#5B6480;font-size:12px;margin-top:16px">Smart Transaction · controle de estoque</p></td></tr></table></body></html>`;
}

export function button(href: string, label: string) {
  return `<p style="margin:24px 0"><a href="${esc(href)}" style="background:#1F3FAE;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;display:inline-block">${esc(label)}</a></p>`;
}

export function inviteEmail(orgName: string, inviter: string, link: string) {
  return layout(
    `${inviter} convidou você para ${orgName}`,
    `<p style="line-height:1.55">Entre no Smart Transaction para registrar entradas e saídas do estoque junto com a equipe. O convite vale por 7 dias.</p>${button(link, 'Aceitar convite')}<p style="color:#5B6480;font-size:13px">Se o botão não abrir, copie este endereço: ${esc(link)}</p>`,
  );
}

export { esc };
