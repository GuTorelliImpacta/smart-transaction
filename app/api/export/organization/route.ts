import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getUserContext } from '@/server/queries/context';

/** LGPD: o owner baixa todos os dados da empresa em JSON. */
export async function GET() {
  const base = await getUserContext();
  if (!base) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const org = base.organizations.find((o) => o.id === base.lastOrganizationId) ?? base.organizations[0];
  if (!org || org.role !== 'owner') return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const supabase = await createClient();
  const pageAll = async (table: string, order: string) => {
    const out: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data } = await supabase.from(table).select('*').eq('organization_id', org.id).order(order).range(from, from + 999);
      out.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    return out;
  };
  const [categories, products, movements, audit] = await Promise.all([
    pageAll('categories', 'name'),
    pageAll('products', 'name'),
    pageAll('stock_movements', 'occurred_at'),
    pageAll('audit_logs', 'created_at'),
  ]);
  const { data: members } = await supabase.rpc('list_members', { p_org: org.id });
  const body = JSON.stringify({ exported_at: new Date().toISOString(), organization: org, members, categories, products, stock_movements: movements, audit_logs: audit }, null, 2);
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="smart-transaction-${org.id.slice(0, 8)}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
