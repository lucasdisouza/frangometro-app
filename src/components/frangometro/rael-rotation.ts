// Rodízio sem repetição seguida de falas, imagens e cenários do Rael.
// O histórico fica no aparelho e sobrevive a recarregar a página.
export type RotationHistory = { lines: string[]; images: string[]; scenes: string[] };
export const rotationKey = 'frangometro:rael-rotation';
const keep = 12;
const empty = (): RotationHistory => ({ lines: [], images: [], scenes: [] });

/** Escolhe um item que não esteja entre os últimos usados (janela = min(3, tamanho-1)). */
export function pickFresh<T>(pool: readonly T[], recent: readonly T[], random: () => number = Math.random): T {
  if (!pool.length) throw new Error('pool vazio');
  const window = Math.min(3, pool.length - 1);
  const banned = new Set(recent.slice(recent.length - window));
  const choices = pool.filter((x) => !banned.has(x));
  const list = choices.length ? choices : pool;
  return list[Math.min(list.length - 1, Math.floor(random() * list.length))] as T;
}

export function readRotation(): RotationHistory {
  try {
    const raw = JSON.parse(localStorage.getItem(rotationKey) ?? 'null') as Partial<RotationHistory> | null;
    const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(-keep) : []);
    return raw ? { lines: arr(raw.lines), images: arr(raw.images), scenes: arr(raw.scenes) } : empty();
  } catch {
    return empty();
  }
}

export function remember(kind: keyof RotationHistory, value: string): void {
  try {
    const h = readRotation();
    h[kind] = [...h[kind], value].slice(-keep);
    localStorage.setItem(rotationKey, JSON.stringify(h));
  } catch {
    /* armazenamento bloqueado: segue sem memória */
  }
}
