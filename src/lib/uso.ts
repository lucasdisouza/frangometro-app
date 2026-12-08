// Contagem de uso: só números, sem nome nem e-mail de ninguém.
export type Uso = { contas: number; ativas7: number; ativas30: number; contadoEm: string };
const DAY = 24 * 60 * 60 * 1000;

export function contarUso(contas: number, docs: { user_id: string; updated_at: string }[], now: number): Uso {
  const ativas = (dias: number) => new Set(docs.filter(d => now - Date.parse(d.updated_at) <= dias * DAY).map(d => d.user_id)).size;
  return { contas, ativas7: ativas(7), ativas30: ativas(30), contadoEm: new Date(now).toISOString() };
}
