// Fila persistente do que mudou no aparelho e ainda não subiu para a conta.
// Na busca da nuvem, essas fatias são juntadas em vez de substituídas, para nada sumir.
export const UNSYNCED_KEY = 'frangometro:v2:unsynced';

export function readUnsynced(storage: Pick<Storage, 'getItem'>): Set<string> {
  try { const v = JSON.parse(storage.getItem(UNSYNCED_KEY) ?? '[]'); return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []); } catch { return new Set(); }
}
function write(storage: Pick<Storage, 'setItem' | 'removeItem'>, keys: Set<string>) {
  try { if (keys.size) storage.setItem(UNSYNCED_KEY, JSON.stringify([...keys])); else storage.removeItem(UNSYNCED_KEY); } catch { /* sem espaço: a fila em memória continua */ }
}
export function markUnsynced(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, keys: string[]) {
  const s = readUnsynced(storage); const before = s.size; keys.forEach(k => s.add(k)); if (s.size !== before) write(storage, s);
}
export function clearUnsynced(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, keys: string[]) {
  const s = readUnsynced(storage); let changed = false; keys.forEach(k => { if (s.delete(k)) changed = true; }); if (changed) write(storage, s);
}

function itemKey(x: unknown) {
  if (x && typeof x === 'object') { const o = x as { id?: unknown; legacyId?: unknown }; if (o.id != null) return 'id:' + String(o.id); if (o.legacyId != null) return 'legacy:' + String(o.legacyId); }
  return 'json:' + JSON.stringify(x);
}
/**
 * Junta a versão do aparelho (ainda não enviada) com a da conta.
 * Listas: une por id (a versão do aparelho vale quando os dois têm o mesmo item). Outros valores: vale o aparelho.
 * `preferRemote` escolhe a versão da conta para um item repetido (ex.: foto com link novo).
 */
export function mergeDoc(local: unknown, remote: unknown, preferRemote?: (local: unknown, remote: unknown) => boolean): unknown {
  if (!Array.isArray(local) || !Array.isArray(remote)) return local === undefined ? remote : local;
  const byKey = new Map<string, unknown>(); local.forEach(x => byKey.set(itemKey(x), x));
  const out: unknown[] = []; const seen = new Set<string>();
  for (const r of remote) { const k = itemKey(r); if (seen.has(k)) continue; seen.add(k); const l = byKey.get(k); out.push(byKey.has(k) && !(preferRemote?.(l, r)) ? l : r); }
  for (const l of local) { const k = itemKey(l); if (!seen.has(k)) { seen.add(k); out.push(l); } }
  return out;
}
