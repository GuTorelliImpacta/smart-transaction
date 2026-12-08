import { NextResponse, type NextRequest } from 'next/server';
import { toCsv } from '@/lib/csv';
import { formatDateTime } from '@/lib/format';
import { exportMovements } from '@/server/queries/movements';
import { getUserContext } from '@/server/queries/context';

const TYPE_LABEL: Record<string, string> = {
  purchase: 'Entrada', sale: 'Saída', loss: 'Perda', adjustment: 'Ajuste', reversal: 'Estorno',
};

export async function GET(request: NextRequest) {
  const base = await getUserContext();
  if (!base) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const org = base.organizations.find((o) => o.id === base.lastOrganizationId) ?? base.organizations[0];
  if (!org) return NextResponse.json({ error: 'no organization' }, { status: 404 });

  const sp = request.nextUrl.searchParams;
  const rows = await exportMovements(org.id, org.timezone, {
    from: sp.get('from') ?? undefined,
    to: sp.get('to') ?? undefined,
    type: sp.get('type') ?? undefined,
    product: sp.get('product') ?? undefined,
    category: sp.get('category') ?? undefined,
    user: sp.get('user') ?? undefined,
  });
  // operador nunca recebe custo: a view já devolve nulo; as colunas simplesmente ficam vazias.
  const csv = toCsv(
    ['Data', 'Tipo', 'Produto', 'Quantidade', 'Unidade', 'Saldo após', 'Custo unitário', 'Preço unitário', 'Valor total', 'Motivo', 'Observação', 'Registrado por', 'Estornado'],
    rows.map((r) => [
      formatDateTime(r.occurred_at, org.timezone),
      TYPE_LABEL[r.type] ?? r.type,
      r.product_name,
      r.quantity,
      r.product_unit,
      r.balance_after,
      r.unit_cost ?? '',
      r.unit_price,
      r.total_value ?? '',
      r.reason ?? '',
      r.note ?? '',
      r.created_by_name ?? '',
      r.is_reversed ? 'sim' : '',
    ]),
  );
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="movimentacoes-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
