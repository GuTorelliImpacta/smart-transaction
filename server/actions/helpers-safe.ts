/** Só caminhos internos: evita open redirect via ?next=. (Módulo puro, testável.) */
export function safeNext(next: string | null | undefined, fallback = '/app'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return fallback;
  return next;
}
