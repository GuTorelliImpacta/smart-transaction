'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Download, FileSpreadsheet, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { IMPORT_TEMPLATE, MAX_IMPORT_BYTES, parseProductsCsv, type ImportParse } from '@/lib/import';
import { formatCurrency } from '@/lib/format';
import { importProducts, type ImportReport } from '@/server/actions/products';

export function ImportForm() {
  const router = useRouter();
  const [csv, setCsv] = React.useState<string | null>(null);
  const [fileName, setFileName] = React.useState('');
  const [parsed, setParsed] = React.useState<ImportParse | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [report, setReport] = React.useState<ImportReport | null>(null);

  const templateHref = React.useMemo(() => `data:text/csv;charset=utf-8,${encodeURIComponent(IMPORT_TEMPLATE)}`, []);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setError(null); setReport(null);
    if (f.size > MAX_IMPORT_BYTES) return setError('Arquivo grande demais. O limite é 1 MB.');
    const text = await f.text();
    setCsv(text); setFileName(f.name);
    setParsed(parseProductsCsv(text));
  }

  const valid = parsed?.rows.filter((r) => r.data) ?? [];
  const invalid = parsed?.rows.filter((r) => !r.data) ?? [];

  async function run() {
    if (!csv) return;
    setBusy(true); setError(null);
    const res = await importProducts(csv);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setReport(res.data);
    router.refresh();
  }

  if (report)
    return (
      <Card><CardBody className="space-y-4">
        <div className="flex items-center gap-3"><CheckCircle2 className="h-8 w-8 text-ok" aria-hidden />
          <div><h2 className="text-xl">{report.created} {report.created === 1 ? 'produto importado' : 'produtos importados'}</h2>
            <p className="text-muted">{report.skipped.length ? `${report.skipped.length} linhas ficaram de fora. Veja abaixo, corrija e importe só elas.` : 'Todas as linhas entraram.'}</p></div></div>
        {report.stoppedByPlan && <p role="alert" className="rounded-control bg-low-bg px-3 py-2 text-low">Chegamos ao limite de produtos do seu plano e paramos por aqui.</p>}
        {report.skipped.length > 0 && (
          <ul className="max-h-64 divide-y divide-border overflow-y-auto rounded-control border border-border text-sm">
            {report.skipped.map((s, i) => <li key={i} className="flex gap-3 px-3 py-2"><span className="num w-16 shrink-0 text-muted">{s.line ? `Linha ${s.line}` : 'Geral'}</span><span>{s.errors.join(' ')}</span></li>)}
          </ul>
        )}
        <div className="flex gap-2"><Button onClick={() => router.push('/app/produtos')}>Ver produtos</Button><Button variant="outline" onClick={() => { setReport(null); setCsv(null); setParsed(null); }}>Importar outro arquivo</Button></div>
      </CardBody></Card>
    );

  return (
    <div className="space-y-4">
      <Card><CardBody className="space-y-3">
        <ol className="list-inside list-decimal space-y-1 text-muted">
          <li>Baixe o modelo e preencha uma linha por produto.</li>
          <li>Envie o arquivo: mostramos o que vai entrar e o que tem erro.</li>
          <li>Importe só as linhas válidas.</li>
        </ol>
        <div className="flex flex-wrap gap-2">
          <a href={templateHref} download="modelo-produtos.csv" className="touch inline-flex items-center gap-2 rounded-control border border-border px-4 font-medium hover:bg-surface-2"><Download className="h-4 w-4" aria-hidden />Baixar modelo</a>
          <label className="touch inline-flex cursor-pointer items-center gap-2 rounded-control bg-primary px-4 font-medium text-primary-fg hover:bg-primary-hover">
            <FileSpreadsheet className="h-4 w-4" aria-hidden />{fileName || 'Escolher arquivo CSV'}
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
        </div>
        <p className="text-sm text-muted">Colunas: nome (obrigatória), unidade, estoque_minimo, categoria, sku, codigo_barras, custo, preco_venda, estoque_inicial, descricao. Aceitamos vírgula decimal e separador ; ou ,</p>
      </CardBody></Card>

      {error && <p role="alert" className="rounded-control bg-loss-bg px-3 py-2 text-loss">{error}</p>}
      {parsed?.headerError && <p role="alert" className="rounded-control bg-loss-bg px-3 py-2 text-loss">{parsed.headerError}</p>}

      {parsed && !parsed.headerError && (
        <Card><CardBody className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p><strong className="text-ok">{valid.length} válidas</strong>{invalid.length > 0 && <> · <strong className="text-loss">{invalid.length} com erro</strong></>}</p>
            <Button onClick={run} loading={busy} disabled={valid.length === 0}>Importar {valid.length} {valid.length === 1 ? 'produto' : 'produtos'}</Button>
          </div>
          <div className="max-h-96 overflow-auto rounded-control border border-border">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-surface-2 text-muted"><tr><th className="px-3 py-2">Linha</th><th className="px-3 py-2">Produto</th><th className="px-3 py-2 text-right">Mín.</th><th className="px-3 py-2 text-right">Custo</th><th className="px-3 py-2 text-right">Preço</th><th className="px-3 py-2 text-right">Estoque</th><th className="px-3 py-2">Situação</th></tr></thead>
              <tbody className="divide-y divide-border">
                {parsed.rows.slice(0, 200).map((r) => (
                  <tr key={r.line} className={r.data ? '' : 'bg-loss-bg/40'}>
                    <td className="num px-3 py-2 text-muted">{r.line}</td>
                    <td className="px-3 py-2">{r.data?.name ?? '—'}</td>
                    <td className="num px-3 py-2 text-right">{r.data?.min_stock ?? ''}</td>
                    <td className="num px-3 py-2 text-right">{r.data ? formatCurrency(r.data.cost_price) : ''}</td>
                    <td className="num px-3 py-2 text-right">{r.data ? formatCurrency(r.data.sale_price) : ''}</td>
                    <td className="num px-3 py-2 text-right">{r.data?.initial_stock ?? ''}</td>
                    <td className="px-3 py-2">{r.data ? <span className="inline-flex items-center gap-1 text-ok"><CheckCircle2 className="h-4 w-4" aria-hidden />OK</span> : <span className="inline-flex items-start gap-1 text-loss"><XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{r.errors.join(' ')}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {parsed.rows.length > 200 && <p className="text-sm text-muted">Mostrando as 200 primeiras linhas; todas serão importadas.</p>}
        </CardBody></Card>
      )}
    </div>
  );
}
