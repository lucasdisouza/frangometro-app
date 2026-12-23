import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { markUnsynced, readDeletedItems, recordDeletedItems, TOMBSTONE_KEYS } from './sync-merge';
import {
  itemId,
  normalizeStoredValue,
  normalizeSyncValue,
  withoutDeletedItems,
} from './state-normalize';

export const storagePrefix = 'frangometro:v2:';

/** Normaliza e já tira item com tombstone (apagado em algum aparelho). */
function cleanValue<T>(key: string, value: unknown, fallback: T): T {
  const normalized = normalizeStoredValue(key, value, fallback);
  if (!TOMBSTONE_KEYS.has(key)) return normalized;
  try {
    return withoutDeletedItems(key, normalized, readDeletedItems(localStorage));
  } catch {
    return normalized;
  }
}

// Lê do aparelho depois da hidratação (evita divergência no servidor) e avisa a
// sincronia quando algo muda de verdade — não quando só foi carregado.
// Todo valor que entra (aparelho, conta, restauração ou tela) é normalizado:
// JSON válido com formato errado nunca derruba a tela em loop.
export function useLocalState<T>(
  key: string,
  initial: T | (() => T),
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const fallbackRef = useRef<T | undefined>(undefined);
  if (fallbackRef.current === undefined) {
    fallbackRef.current = typeof initial === 'function' ? (initial as () => T)() : initial;
  }
  const fallback = fallbackRef.current;
  const [value, setValueRaw] = useState<T>(() => normalizeStoredValue(key, fallback, fallback));
  const [ready, setReady] = useState(false);
  const saved = useRef<string | null>(null);
  // O valor padrão gravado na primeira abertura não é uma mudança da pessoa: não entra na fila de envio.
  const defaultWrite = useRef(false);
  const valueRef = useRef(value);
  valueRef.current = value;

  const setValue = useCallback<Dispatch<SetStateAction<T>>>(
    action => {
      const previous = valueRef.current;
      const nextRaw =
        typeof action === 'function' ? (action as (v: T) => T)(previous) : action;
      const normalizedNext = normalizeStoredValue(key, nextRaw, fallback);
      // Exclusão de item de lista ganha tombstone: apagar offline não
      // ressuscita quando o merge juntar a cópia velha de outro aparelho.
      // Item que volta (desfazer/restaurar) perde o tombstone.
      if (TOMBSTONE_KEYS.has(key) && Array.isArray(previous) && Array.isArray(normalizedNext)) {
        const before = new Set(previous.map(itemId).filter((id): id is string => !!id));
        const after = new Set(normalizedNext.map(itemId).filter((id): id is string => !!id));
        const removed = [...before].filter(id => !after.has(id));
        const restored = [...after].filter(id => !before.has(id));
        if (removed.length || restored.length) {
          try {
            recordDeletedItems(localStorage, key, removed, restored);
          } catch { /* armazenamento indisponível: segue sem tombstone */ }
        }
      }
      const next = cleanValue(key, normalizedNext, fallback);
      valueRef.current = next;
      setValueRaw(next);
    },
    [key, fallback],
  );

  useEffect(() => {
    try {
      const stored = localStorage.getItem(storagePrefix + key);
      if (stored !== null) {
        try {
          const parsed: unknown = JSON.parse(stored);
          const normalized = cleanValue(key, parsed, fallback);
          setValueRaw(normalized);
          valueRef.current = normalized;
          // Formato errado corrigido na leitura: regrava limpo e sincroniza,
          // para a cópia quebrada não voltar da conta.
          if (JSON.stringify(normalized) !== stored) {
            saved.current = null;
            defaultWrite.current = false;
          } else {
            saved.current = stored;
          }
        } catch {
          // corrompido: guarda cópia antes que o padrão sobrescreva
          try {
            localStorage.setItem(storagePrefix + key + ':corrompido', stored);
          } catch { /* sem espaço nem pra cópia */ }
          defaultWrite.current = true;
        }
      } else defaultWrite.current = true;
    } catch { /* An unavailable store keeps the safe default. */ }
    setReady(true);
    // fallback é estável por chave; reler só quando a chave muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    const text = JSON.stringify(value);
    if (text === saved.current) return;
    saved.current = text;
    try {
      localStorage.setItem(storagePrefix + key, text);
      if (defaultWrite.current) defaultWrite.current = false;
      else markUnsynced(localStorage, [key]);
    } catch {
      saved.current = null; // não marcou como salvo: a próxima mudança tenta de novo
      window.dispatchEvent(new CustomEvent('frango-storage-error'));
      return;
    }
    window.dispatchEvent(new CustomEvent('frango-doc-changed', { detail: { key } }));
  }, [key, value, ready]);

  // A sincronia trocou o documento por baixo (ex.: foto enviada virou link): relê sem marcar como mudança.
  useEffect(() => {
    const onReplaced = (event: Event) => {
      if ((event as CustomEvent<{ key: string }>).detail?.key !== key) return;
      try {
        const stored = localStorage.getItem(storagePrefix + key);
        if (stored === null || stored === saved.current) return;
        const normalized = cleanValue(key, JSON.parse(stored), fallback);
        saved.current = JSON.stringify(normalized);
        valueRef.current = normalized;
        setValueRaw(normalized);
      } catch { /* mantém o que está na tela */ }
    };
    window.addEventListener('frango-doc-replaced', onReplaced);
    return () => window.removeEventListener('frango-doc-replaced', onReplaced);
  }, [key, fallback]);

  return [value, setValue, ready];
}

// Chaves internas do aparelho: não entram na cópia nem voltam de uma cópia.
const INTERNAL_KEYS = new Set(['sync-meta', 'unsynced', 'write-test', 'restore-test']);
const isInternalKey = (key: string) =>
  INTERNAL_KEYS.has(key) || key.endsWith(':corrompido') || key.startsWith('backup-');

export function exportLocalData() {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(storagePrefix)) continue;
    const name = key.slice(storagePrefix.length);
    if (isInternalKey(name)) continue;
    try {
      data[key] = normalizeSyncValue(name, JSON.parse(localStorage.getItem(key) ?? 'null'));
    } catch { /* fatia ilegível fica fora da cópia, sem derrubar a exportação */ }
  }
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 2, data }, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = 'frangometro-copia.json';
  a.click();
  URL.revokeObjectURL(url);
}

export function restoreLocalData(text: string) {
  const parsed = JSON.parse(text) as { version?: unknown; data?: unknown };
  if (
    parsed.version !== 2 ||
    !parsed.data ||
    typeof parsed.data !== 'object' ||
    Array.isArray(parsed.data)
  ) {
    throw new Error('Cópia incompatível');
  }
  localStorage.setItem(storagePrefix + 'restore-test', 'true');
  localStorage.removeItem(storagePrefix + 'restore-test');
  const restored: string[] = [];
  const before = new Map<string, string | null>();
  try {
    for (const [key, value] of Object.entries(parsed.data as Record<string, unknown>)) {
      if (!key.startsWith(storagePrefix)) continue;
      const name = key.slice(storagePrefix.length);
      if (isInternalKey(name)) continue;
      if (!before.has(key)) before.set(key, localStorage.getItem(key));
      // Cópia adulterada/formato errado entra normalizada, nunca crua.
      localStorage.setItem(key, JSON.stringify(normalizeSyncValue(name, value)));
      restored.push(name);
    }
  } catch (e) {
    // Sem espaço no meio: desfaz o que já gravou, nada fica pela metade.
    for (const [key, old] of before) {
      try { if (old === null) localStorage.removeItem(key); else localStorage.setItem(key, old); } catch { /* segue desfazendo */ }
    }
    throw e;
  }
  markUnsynced(localStorage, restored);
  window.location.reload();
}
