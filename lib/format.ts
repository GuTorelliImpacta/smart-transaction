// Formatação brasileira: R$ 1.234,56 · dd/mm/aaaa · fuso da empresa.

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const num3 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });
const num0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

export const DEFAULT_TZ = 'America/Sao_Paulo';

export function formatCurrency(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  return brl.format(Number(value));
}

export function formatQuantity(value: number | string | null | undefined, unit?: string): string {
  if (value === null || value === undefined || value === '') return '—';
  const text = num3.format(Number(value));
  return unit ? `${text} ${unit}` : text;
}

export function formatInteger(value: number | string | null | undefined): string {
  return num0.format(Number(value ?? 0));
}

export function formatPercent(value: number): string {
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value)}%`;
}

export function formatDate(value: string | Date, tz: string = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: tz, day: '2-digit', month: '2-digit', year: 'numeric' }).format(
    new Date(value),
  );
}

export function formatDateTime(value: string | Date, tz: string = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: tz,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

/** Aceita "1,5", "1.234,56", "1234.56" e "R$ 10,00". Retorna null se não for número. */
export function parseDecimal(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') return Number.isFinite(input) ? input : null;
  let s = input.replace(/[^\d,.\-]/g, '').trim();
  if (!s || s === '-') return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    // o último separador é o decimal
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma > -1) {
    s = s.replace(',', '.');
  } else if (lastDot > -1 && s.indexOf('.') !== lastDot) {
    s = s.replace(/\./g, ''); // vários pontos = milhar
  } else if (lastDot > -1 && /^-?[1-9]\d{0,2}\.\d{3}$/.test(s)) {
    s = s.replace('.', ''); // "1.234" no Brasil é mil duzentos e trinta e quatro
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function daysUntil(date: string | Date, now: Date = new Date()): number {
  return Math.ceil((new Date(date).getTime() - now.getTime()) / 86_400_000);
}
