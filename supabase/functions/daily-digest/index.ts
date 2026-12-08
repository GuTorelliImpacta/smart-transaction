// Edge Function (Deno): resumo diário às 7h (horário da empresa) com os itens abaixo do mínimo.
// Agendada de hora em hora pelo Supabase Cron (veja README, seção "Resumo diário").
// A função SQL digest_targets() só devolve empresas cujo horário local é 7h e que têm alertas.
import { createClient } from 'npm:@supabase/supabase-js@2';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('unauthorized', { status: 401 });
  }
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await supabase.rpc('digest_targets');
  if (error) return new Response(error.message, { status: 500 });

  let sent = 0;
  for (const t of data ?? []) {
    const items = (t.items ?? []) as { name: string; unit: string; stock: number; min: number; status: string }[];
    if (!items.length || !t.recipients?.length) continue; // sem alertas, sem e-mail
    const rows = items
      .slice(0, 40)
      .map(
        (i) => `<tr><td style="padding:6px 0">${esc(i.name)}</td><td align="right">${i.stock} ${esc(i.unit)}</td>
        <td align="right" style="color:#5B6480">mín. ${i.min}</td><td align="right">${i.status === 'zero' ? '⛔ zerado' : '⚠️ baixo'}</td></tr>`,
      )
      .join('');
    const html = `<div style="font-family:Inter,Arial,sans-serif;color:#0E1530;max-width:560px">
      <h2>${items.length} ${items.length === 1 ? 'produto precisa' : 'produtos precisam'} de reposição</h2>
      <p>Bom dia! Estes itens de <b>${esc(t.organization_name)}</b> estão no mínimo ou abaixo dele:</p>
      <table width="100%" cellspacing="0">${rows}</table>
      <p><a href="${Deno.env.get('SITE_URL')}/app/repor" style="background:#1F3FAE;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none">Ver lista de compras</a></p></div>`;
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: Deno.env.get('EMAIL_FROM'), to: t.recipients, subject: `Repor hoje: ${items.length} ${items.length === 1 ? 'item' : 'itens'}`, html }),
    });
    if (res.ok) sent++;
  }
  return Response.json({ sent });
});
