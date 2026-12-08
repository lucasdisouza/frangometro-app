// Treino em andamento que não deveria mais estar aberto (regras puras e testadas).
type SessionLike = { id: string; start: number; exercises?: { sets?: { done?: boolean }[] }[] } | null | undefined;

/** Treino aberto há mais que isso, sem nenhuma série marcada, foi esquecido: sai sozinho. */
export const STALE_EMPTY_SESSION_MS = 6 * 3600000;
/** Quantos treinos encerrados (terminados ou descartados) o app lembra para não reabrir. */
export const ENDED_WORKOUTS_LIMIT = 200;

const hasDoneSet = (s: NonNullable<SessionLike>) => (s.exercises ?? []).some(e => (e?.sets ?? []).some(x => x?.done));

/**
 * Por que o treino aberto deve sair: 'ended' quando ele já foi terminado ou descartado
 * (em qualquer aparelho), 'stale' quando ficou esquecido vazio. null mantém o treino.
 */
export function closeSessionReason(session: SessionLike, ended: string[], historyIds: Iterable<string>, now: number): 'ended' | 'stale' | null {
  if (!session || typeof session !== 'object' || !session.id) return null;
  if ((Array.isArray(ended) && ended.includes(session.id)) || new Set(historyIds).has(session.id)) return 'ended';
  if (Number.isFinite(session.start) && now - session.start > STALE_EMPTY_SESSION_MS && !hasDoneSet(session)) return 'stale';
  return null;
}

/** Guarda o id do treino encerrado (mais recente primeiro, sem repetir, com limite). */
export function rememberEnded(list: string[], id: string): string[] {
  const base = Array.isArray(list) ? list.filter(x => typeof x === 'string' && x !== id) : [];
  return [id, ...base].slice(0, ENDED_WORKOUTS_LIMIT);
}

/** Treinos apagados de propósito: a lista vai para a nuvem e impede que o treino volte de outro aparelho (a junta é por união). */
export function forgetDeleted(list: string[], ids: string[]): string[] {
  const base = Array.isArray(list) ? list.filter(x => typeof x === 'string') : [];
  return [...new Set([...ids.filter(x => typeof x === 'string'), ...base])].slice(0, 1000);
}
export function withoutDeleted<T extends { id: string }>(items: T[], deleted: string[]): T[] {
  if (!Array.isArray(items) || !Array.isArray(deleted) || !deleted.length) return items;
  const gone = new Set(deleted);
  return items.some(w => w && gone.has(w.id)) ? items.filter(w => !(w && gone.has(w.id))) : items;
}
