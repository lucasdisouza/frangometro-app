// Cache curto de Granja/Loja (Lucas, 23/12/2026: "demorando um pouco pra
// carregar"). Trocar de aba e voltar não pode refazer todas as consultas:
// o último resultado aparece na hora e a rede só confirma em segundo plano
// quando o cache passa da validade. Cache é só em memória (some ao fechar
// o app) e a chave carrega o dono, pra conta trocada nunca ver dado alheio;
// URL assinada de foto vale 10 min, então a validade fica bem abaixo disso.

type Entry = { at: number; value: unknown };
const entries = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

export const GRANJA_CACHE_MS = 45_000;
export const LOJA_CACHE_MS = 120_000;

export function peekCache<T>(key: string): T | null {
  const entry = entries.get(key);
  return entry ? (entry.value as T) : null;
}

export function cacheAgeMs(key: string, now = Date.now()): number {
  const entry = entries.get(key);
  return entry ? now - entry.at : Number.POSITIVE_INFINITY;
}

export function putCache<T>(key: string, value: T, now = Date.now()): T {
  entries.set(key, { at: now, value });
  return value;
}

/** Busca com dedupe: duas telas pedindo ao mesmo tempo = uma consulta só.
 *  Dentro da validade devolve o cache sem rede; `force` ignora a validade
 *  (depois de uma ação), mas ainda reaproveita uma busca já em andamento. */
export async function cachedLoad<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
  force = false,
): Promise<T> {
  if (!force && cacheAgeMs(key) < ttlMs) return peekCache<T>(key) as T;
  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) return running;
  const promise = loader()
    .then(value => putCache(key, value))
    .finally(() => { inflight.delete(key); });
  inflight.set(key, promise as Promise<unknown>);
  return promise;
}

export function invalidateCache(prefix: string) {
  for (const key of [...entries.keys()]) {
    if (key.startsWith(prefix)) entries.delete(key);
  }
}

/** Prefetch só quando o aparelho está ocioso e a rede não pediu economia. */
export function prefetchWhenIdle(task: () => void) {
  if (typeof window === 'undefined') return;
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (connection?.saveData || connection?.effectiveType === '2g' || connection?.effectiveType === 'slow-2g') return;
  const run = () => { try { task(); } catch { /* prefetch é bônus, nunca erro na tela */ } };
  const idle = (window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  }).requestIdleCallback;
  if (idle) idle(run, { timeout: 2500 });
  else window.setTimeout(run, 1200);
}
