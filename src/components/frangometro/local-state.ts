import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { markUnsynced } from './sync-merge';

export const storagePrefix = 'frangometro:v2:';

// Lê do aparelho depois da hidratação (evita divergência no servidor) e avisa a
// sincronia quando algo muda de verdade — não quando só foi carregado.
export function useLocalState<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  const saved = useRef<string | null>(null);
  // O valor padrão gravado na primeira abertura não é uma mudança da pessoa: não entra na fila de envio.
  const defaultWrite = useRef(false);
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storagePrefix + key);
      if (stored !== null) {
        try { setValue(JSON.parse(stored)); saved.current = stored; }
        catch { // corrompido: guarda cópia antes que o padrão sobrescreva
          try { localStorage.setItem(storagePrefix + key + ':corrompido', stored); } catch { /* sem espaço nem pra cópia */ }
          defaultWrite.current = true;
        }
      } else defaultWrite.current = true;
    } catch { /* An unavailable store keeps the safe default. */ }
    setReady(true);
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
        saved.current = stored;
        setValue(JSON.parse(stored));
      } catch { /* mantém o que está na tela */ }
    };
    window.addEventListener('frango-doc-replaced', onReplaced);
    return () => window.removeEventListener('frango-doc-replaced', onReplaced);
  }, [key]);
  return [value, setValue, ready];
}

export function exportLocalData() {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    // O estado da sincronia é deste aparelho, não entra na cópia.
    if (key?.startsWith(storagePrefix) && key !== storagePrefix + 'sync-meta') data[key] = JSON.parse(localStorage.getItem(key) ?? 'null');
  }
  const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 2, data }, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'frangometro-copia.json';
  a.click();
  URL.revokeObjectURL(url);
}

export function restoreLocalData(text: string) {
  const parsed = JSON.parse(text);
  if (parsed.version !== 2 || !parsed.data || typeof parsed.data !== 'object') throw new Error('Cópia incompatível');
  localStorage.setItem(storagePrefix + 'restore-test', 'true');
  localStorage.removeItem(storagePrefix + 'restore-test');
  const restored: string[] = [];
  for (const [key, value] of Object.entries(parsed.data)) if (key.startsWith(storagePrefix) && key !== storagePrefix + 'sync-meta') { localStorage.setItem(key, JSON.stringify(value)); restored.push(key.slice(storagePrefix.length)); }
  markUnsynced(localStorage, restored);
  window.location.reload();
}
