import { useSyncExternalStore } from 'react';
import { scheduleRestPush, cancelRestPush } from '@/lib/rest-timer.functions';
import { pickRestMessageIndex } from '@/lib/rest-messages';

const LAST_KEY = 'frangometro:rest-last-message';
const readLast = (): number | null => { try { const v = Number(localStorage.getItem(LAST_KEY)); return localStorage.getItem(LAST_KEY) === null || !Number.isInteger(v) ? null : v; } catch { return null; } };
const writeLast = (i: number) => { try { localStorage.setItem(LAST_KEY, String(i)); } catch { /* sem armazenamento */ } };
/** Sorteia a frase do próximo aviso (diferente da anterior) e guarda no aparelho. Chamado uma vez por descanso. */
export function nextRestMessageIndex(): number { const i = pickRestMessageIndex(readLast()); writeLast(i); return i; }
let pendingVariant: number | null = null;
/** Frase já sorteada para o descanso em curso; o aviso dentro do app usa a mesma. */
export function currentRestVariant(): number | null { return pendingVariant; }

// System notifications come only from the server; the training screen keeps its local sound/vibration.
export function scheduleRestNotification(restUntil: number): () => void {
  void restUntil;
  return () => undefined;
}

export type RestPushStatus = 'ok' | 'no-permission' | 'no-device' | 'error' | 'idle';
let status: RestPushStatus = 'idle';
const listeners = new Set<() => void>();
function setStatus(next: RestPushStatus) { if (status !== next) { status = next; listeners.forEach(l => l()); } }
/** Estado do aviso com app fechado, para mostrar na tela do descanso. */
export function useRestPushStatus(): RestPushStatus {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, () => status, () => 'idle' as RestPushStatus);
}

let scheduledUntil = 0;
let queue = Promise.resolve();
/** Agenda o envio pelo servidor (vale com o app fechado). Silencioso se não houver conta ou aparelho ativado. */
export function syncRestServerPush(restUntil: number): void {
  if (typeof window === 'undefined') return;
  if (!('Notification' in window) || Notification.permission !== 'granted') { if (restUntil > Date.now()) setStatus('no-permission'); if (!restUntil || restUntil <= Date.now()) pendingVariant = null; return; }
  if (!restUntil || restUntil <= Date.now()) {
    pendingVariant = null;
    const previous = scheduledUntil;
    scheduledUntil = 0;
    // At natural expiry, let the callback deliver; only an early stop cancels it.
    if (previous > Date.now()) queue = queue.then(async () => { await cancelRestPush(); }).catch(() => undefined);
    return;
  }
  if (scheduledUntil === restUntil) return;
  scheduledUntil = restUntil;
  const variant = nextRestMessageIndex();
  pendingVariant = variant;
  queue = queue.then(async () => {
    if (scheduledUntil !== restUntil) return;
    const seconds = Math.ceil((restUntil - Date.now()) / 1000);
    if (seconds <= 0) return;
    const r = await scheduleRestPush({ data: { seconds: Math.max(5, seconds), origin: window.location.origin, variant } });
    setStatus(r.devices > 0 ? 'ok' : 'no-device');
  }).catch(() => { if (scheduledUntil === restUntil) scheduledUntil = 0; setStatus('error'); });
}
