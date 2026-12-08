import { describe, expect, it } from 'vitest';
import { parseCsv, toCsv } from '@/lib/csv';
import { IMPORT_TEMPLATE, parseProductsCsv } from '@/lib/import';

describe('csv', () => {
  it('detecta ; e aspas', () => expect(parseCsv('a;b\n"x;y";"z ""q"""\n')).toEqual([['a', 'b'], ['x;y', 'z "q"']]));
  it('aceita BOM e CRLF', () => expect(parseCsv('﻿a,b\r\n1,2\r\n')).toEqual([['a', 'b'], ['1', '2']]));
  it('exporta neutralizando fórmulas', () => expect(toCsv(["n"], [["=HYPERLINK(\"x\")"], ["-5"], ["ok"]])).toContain("'=HYPERLINK"));
  it('mantém números negativos', () => expect(toCsv(['n'], [['-5']])).toContain('\r\n-5'));
});

describe('importação de produtos', () => {
  it('lê o modelo oficial', () => {
    const r = parseProductsCsv(IMPORT_TEMPLATE);
    expect(r.headerError).toBeNull();
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0].data).toMatchObject({ name: 'Coca-Cola 2L', unit: 'un', min_stock: 12, cost_price: 6.5, sale_price: 10, initial_stock: 24 });
    expect(r.rows[1].data?.initial_stock).toBe(8.5);
  });
  it('erra por linha, sem derrubar o arquivo', () => {
    const r = parseProductsCsv('nome;unidade;custo\nOk;kg;1,5\n;un;2\nRuim;xx;3\nNeg;un;-1');
    expect(r.rows.map((x) => x.errors.length > 0)).toEqual([false, true, true, true]);
    expect(r.rows[1].errors[0]).toMatch(/Nome em branco/);
    expect(r.rows[2].errors[0]).toMatch(/Unidade/);
  });
  it('sku duplicado no arquivo', () => {
    const r = parseProductsCsv('nome;sku\nA;x1\nB;X1');
    expect(r.rows[1].errors[0]).toMatch(/SKU repetido/);
  });
  it('sem coluna nome', () => expect(parseProductsCsv('foo;bar\n1;2').headerError).toMatch(/nome/));
  it('aceita cabeçalhos em português alternativos', () => {
    const r = parseProductsCsv('Produto;Preço de venda;Estoque mínimo\nPão;0,50;10');
    expect(r.rows[0].data).toMatchObject({ name: 'Pão', sale_price: 0.5, min_stock: 10 });
  });
  it('300 linhas importam rápido', () => {
    const lines = ['nome;unidade;custo;preco_venda;estoque_inicial', ...Array.from({ length: 300 }, (_, i) => `P${i};un;1,00;2,00;5`)];
    const t = performance.now();
    const r = parseProductsCsv(lines.join('\n'));
    expect(r.rows.filter((x) => x.data)).toHaveLength(300);
    expect(performance.now() - t).toBeLessThan(500);
  });
});
