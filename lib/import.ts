import { parseCsv } from '@/lib/csv';
import { parseDecimal } from '@/lib/format';
import type { ProductUnit } from '@/types/domain';

export const IMPORT_HEADERS = [
  'nome',
  'unidade',
  'estoque_minimo',
  'categoria',
  'sku',
  'codigo_barras',
  'custo',
  'preco_venda',
  'estoque_inicial',
  'descricao',
] as const;

export const IMPORT_TEMPLATE =
  '﻿' +
  IMPORT_HEADERS.join(';') +
  '\r\n' +
  'Coca-Cola 2L;un;12;Bebidas;COCA2L;7894900011517;6,50;10,00;24;Refrigerante 2 litros\r\n' +
  'Mussarela fatiada;kg;3;Frios;MUSS01;;38,00;54,90;8,5;\r\n';

export const MAX_IMPORT_ROWS = 2000;
export const MAX_IMPORT_BYTES = 1_000_000;

const UNIT_ALIASES: Record<string, ProductUnit> = {
  un: 'un', und: 'un', unid: 'un', unidade: 'un',
  kg: 'kg', quilo: 'kg', g: 'g', grama: 'g',
  l: 'l', lt: 'l', litro: 'l', ml: 'ml',
  cx: 'cx', caixa: 'cx', pct: 'pct', pacote: 'pct', pc: 'pct',
};

const HEADER_ALIASES: Record<string, (typeof IMPORT_HEADERS)[number]> = {
  nome: 'nome', produto: 'nome', name: 'nome',
  unidade: 'unidade', un: 'unidade', unit: 'unidade',
  estoque_minimo: 'estoque_minimo', 'estoque minimo': 'estoque_minimo', minimo: 'estoque_minimo', 'estoque mínimo': 'estoque_minimo',
  categoria: 'categoria', category: 'categoria',
  sku: 'sku', codigo: 'sku',
  codigo_barras: 'codigo_barras', 'código de barras': 'codigo_barras', 'codigo de barras': 'codigo_barras', ean: 'codigo_barras', barcode: 'codigo_barras',
  custo: 'custo', 'preco_custo': 'custo', 'preço de custo': 'custo',
  preco_venda: 'preco_venda', preco: 'preco_venda', 'preço de venda': 'preco_venda', 'preço': 'preco_venda',
  estoque_inicial: 'estoque_inicial', estoque: 'estoque_inicial', 'estoque inicial': 'estoque_inicial',
  descricao: 'descricao', 'descrição': 'descricao',
};

export interface ImportData {
  name: string;
  unit: ProductUnit;
  min_stock: number;
  category: string | null;
  sku: string | null;
  barcode: string | null;
  cost_price: number;
  sale_price: number;
  initial_stock: number;
  description: string | null;
}

export interface ImportRow {
  line: number; // linha no arquivo (cabeçalho = 1)
  errors: string[];
  data: ImportData | null;
}

export interface ImportParse {
  rows: ImportRow[];
  headerError: string | null;
}

const norm = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function parseProductsCsv(text: string): ImportParse {
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], headerError: 'O arquivo está vazio. Baixe o modelo e preencha.' };

  const header = table[0].map((h) => HEADER_ALIASES[norm(h)] ?? HEADER_ALIASES[h.trim().toLowerCase()] ?? null);
  if (!header.includes('nome'))
    return { rows: [], headerError: 'Não achamos a coluna "nome". Baixe o modelo e use os mesmos títulos.' };
  if (table.length - 1 > MAX_IMPORT_ROWS)
    return { rows: [], headerError: `O arquivo tem linhas demais. O limite é ${MAX_IMPORT_ROWS} produtos por importação.` };

  const seenSku = new Map<string, number>();
  const seenBarcode = new Map<string, number>();

  const rows: ImportRow[] = table.slice(1).map((cells, idx) => {
    const line = idx + 2;
    const raw: Partial<Record<(typeof IMPORT_HEADERS)[number], string>> = {};
    header.forEach((h, i) => {
      if (h) raw[h] = (cells[i] ?? '').trim();
    });
    const errors: string[] = [];

    const name = raw.nome ?? '';
    if (!name) errors.push('Nome em branco.');
    if (name.length > 160) errors.push('Nome longo demais (máx. 160).');

    const unitRaw = norm(raw.unidade ?? '');
    const unit = unitRaw ? UNIT_ALIASES[unitRaw] : 'un';
    if (!unit) errors.push(`Unidade "${raw.unidade}" não existe. Use un, kg, g, l, ml, cx ou pct.`);

    const num = (key: (typeof IMPORT_HEADERS)[number], label: string, fallback = 0) => {
      const v = raw[key];
      if (!v) return fallback;
      const n = parseDecimal(v);
      if (n === null || n < 0) {
        errors.push(`${label} inválido: "${v}".`);
        return fallback;
      }
      return n;
    };
    const min_stock = num('estoque_minimo', 'Estoque mínimo');
    const cost_price = num('custo', 'Custo');
    const sale_price = num('preco_venda', 'Preço de venda');
    const initial_stock = num('estoque_inicial', 'Estoque inicial');

    const sku = raw.sku || null;
    const barcode = raw.codigo_barras || null;
    if (sku) {
      const k = sku.toLowerCase();
      if (seenSku.has(k)) errors.push(`SKU repetido (já usado na linha ${seenSku.get(k)}).`);
      else seenSku.set(k, line);
    }
    if (barcode) {
      if (seenBarcode.has(barcode)) errors.push(`Código de barras repetido (linha ${seenBarcode.get(barcode)}).`);
      else seenBarcode.set(barcode, line);
    }

    if (errors.length) return { line, errors, data: null };
    return {
      line,
      errors,
      data: {
        name,
        unit: unit as ProductUnit,
        min_stock,
        category: raw.categoria || null,
        sku,
        barcode,
        cost_price,
        sale_price,
        initial_stock,
        description: raw.descricao || null,
      },
    };
  });

  // linhas totalmente vazias já foram descartadas por parseCsv
  return { rows, headerError: null };
}
