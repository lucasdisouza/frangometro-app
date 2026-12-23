import { useSyncExternalStore } from 'react';
import { scheduleRestPush, cancelRestPush } from '@/lib/rest-timer.functions';
import { getVapidPublicKey, saveSubscription } from '@/lib/reminders.functions';
import { pickRestMessageIndex, restMessageAt } from '@/lib/rest-messages';
import { restEndBeeps, restEndVibration } from './rest-rules';
import { currentSubscription, isIOS, isStandalone, pushSupported, subscribe, swAllowed } from './push-client';

const LAST_KEY = 'frangometro:rest-last-message';
const readLast = (): number | null => { try { const v = Number(localStorage.getItem(LAST_KEY)); return localStorage.getItem(LAST_KEY) === null || !Number.isInteger(v) ? null : v; } catch { return null; } };
const writeLast = (i: number) => { try { localStorage.setItem(LAST_KEY, String(i)); } catch { /* sem armazenamento */ } };
/** Sorteia a frase do próximo aviso (diferente da anterior) e guarda no aparelho. Chamado uma vez por descanso. */
export function nextRestMessageIndex(): number { const i = pickRestMessageIndex(readLast()); writeLast(i); return i; }
let pendingVariant: number | null = null;
/** Frase já sorteada para o descanso em curso; o aviso dentro do app usa a mesma. */
export function currentRestVariant(): number | null { return pendingVariant; }

/* ------------------------------------------------------------------ */
/* Aviso local: som, vibração e notificação do sistema ao zerar.       */
/* Vale em qualquer tela do app (não só na do treino) e, com a tela    */
/* escondida, mostra notificação local. Com o celular bloqueado ou o  */
/* app fechado quem avisa é o push do servidor (syncRestServerPush).   */
/* ------------------------------------------------------------------ */

let restAudio: AudioContext | null = null;
/** Destrava o áudio num toque da pessoa (concluir a série), para o apito poder tocar depois. */
export function unlockRestAudio() { try { restAudio ??= new AudioContext(); if (restAudio.state === 'suspended') void restAudio.resume(); } catch { /* som é opcional */ } }
export function playRestEnd() {
  try {
    unlockRestAudio(); const audio = restAudio; if (!audio) return;
    const t0 = audio.currentTime + .05;
    for (const beep of restEndBeeps) {
      const osc = audio.createOscillator(); const gain = audio.createGain();
      osc.frequency.value = beep.frequency;
      gain.gain.setValueAtTime(0, t0 + beep.start);
      gain.gain.linearRampToValueAtTime(.35, t0 + beep.start + .02);
      gain.gain.setValueAtTime(.35, t0 + beep.start + beep.length - .05);
      gain.gain.linearRampToValueAtTime(0, t0 + beep.start + beep.length);
      osc.connect(gain).connect(audio.destination); osc.start(t0 + beep.start); osc.stop(t0 + beep.start + beep.length);
    }
  } catch { /* som é opcional */ }
}

export type RestAlertOptions = { sound: boolean; vibration: boolean };
let alertOpts: RestAlertOptions = { sound: true, vibration: true };
let alertFor = 0;
let alertedFor = 0;
let alertTimer: ReturnType<typeof setTimeout> | null = null;

async function showLocalNotification() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const message = restMessageAt(currentRestVariant() ?? nextRestMessageIndex());
  const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body: message.body, icon: '/icons/rael-192.png', badge: '/icons/rael-192.png',
    // Mesma tag do push do servidor: se os dois chegarem, o sistema mostra um aviso só.
    tag: 'frangometro-descanso', renotify: true, vibrate: restEndVibration, data: { path: '/treino' },
  };
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration('/sw.js') : undefined;
    if (reg) { await reg.showNotification(message.title, options); return; }
  } catch { /* tenta o construtor abaixo */ }
  try { new Notification(message.title, options); } catch { /* iOS sem PWA instalado não tem construtor */ }
}

function fireRestAlert(restUntil: number) {
  if (alertedFor === restUntil) return;
  alertedFor = restUntil;
  if (alertFor === restUntil) alertFor = 0;
  if (alertTimer) { clearTimeout(alertTimer); alertTimer = null; }
  if (alertOpts.vibration && typeof navigator.vibrate === 'function') { try { navigator.vibrate(restEndVibration); } catch { /* sem vibração */ } }
  if (alertOpts.sound) playRestEnd();
  // Tela escondida (outro app, outra aba): notificação do sistema. Visível, o aviso dentro do app basta.
  if (document.visibilityState !== 'visible') void showLocalNotification();
}

function armRestAlert(restUntil: number) {
  if (alertTimer) clearTimeout(alertTimer);
  // Baseado no timestamp: cada disparo recalcula o que falta, então timer atrasado
  // em segundo plano não congela a contagem — só atrasa o aviso local (o push cobre).
  const tick = () => {
    if (alertFor !== restUntil) return;
    const left = restUntil - Date.now();
    if (left <= 0) { fireRestAlert(restUntil); return; }
    alertTimer = setTimeout(tick, Math.min(left, 30_000));
  };
  tick();
}

let visibilityHooked = false;
function hookVisibility() {
  if (visibilityHooked || typeof document === 'undefined') return;
  visibilityHooked = true;
  document.addEventListener('visibilitychange', () => {
    // Voltou para o app com o descanso já vencido e sem aviso: avisa na hora.
    if (document.visibilityState === 'visible' && alertFor && Date.now() >= alertFor) fireRestAlert(alertFor);
  });
}

/**
 * Agenda o aviso local do fim do descanso. Pode ser chamado por mais de uma tela:
 * o aviso sai uma vez só por descanso. A limpeza só cancela se o descanso foi
 * pulado/ajustado antes de zerar; se já zerou, ela dispara o aviso (a tela do
 * treino zera o restUntil no mesmo instante em que o timer vence).
 */
export function scheduleRestNotification(restUntil: number, opts?: RestAlertOptions): () => void {
  if (typeof window === 'undefined') return () => undefined;
  if (opts) alertOpts = opts;
  hookVisibility();
  if (!restUntil) return () => undefined;
  if (restUntil <= Date.now()) {
    // Montou depois do vencimento (troca de tela no instante final): avisa se for recente.
    if (Date.now() - restUntil < 120_000) fireRestAlert(restUntil);
    return () => undefined;
  }
  if (alertFor !== restUntil) { alertFor = restUntil; armRestAlert(restUntil); }
  return () => {
    if (alertFor !== restUntil) return;
    if (Date.now() >= restUntil) fireRestAlert(restUntil);
    else { if (alertTimer) clearTimeout(alertTimer); alertTimer = null; alertFor = 0; }
  };
}

/* ------------------------------------------------------------------ */
/* Push do servidor: avisa com app fechado / celular bloqueado.        */
/* ------------------------------------------------------------------ */

export type RestPushStatus = 'ok' | 'no-permission' | 'no-device' | 'unsupported' | 'error' | 'idle';
let status: RestPushStatus = 'idle';
const listeners = new Set<() => void>();
function setStatus(next: RestPushStatus) { if (status !== next) { status = next; listeners.forEach(l => l()); } }
/** Estado do aviso com app fechado, para mostrar na tela do descanso. */
export function useRestPushStatus(): RestPushStatus {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, () => status, () => 'idle' as RestPushStatus);
}

const deviceLabel = () => `${isIOS() ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computador'} · ${new Date().toLocaleDateString('pt-BR')}`;

let scheduledUntil = 0;
let lastRestUntil = 0;
let healedEndpoint = '';
let queue = Promise.resolve();

/**
 * Ativa o aviso neste aparelho a partir do descanso (toque da pessoa, contexto certo):
 * pede a permissão, inscreve no push e salva no servidor. Devolve se ativou.
 */
export async function activateRestPush(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!pushSupported() || (isIOS() && !isStandalone())) { setStatus('unsupported'); return false; }
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') { setStatus('no-permission'); return false; }
    if (swAllowed()) {
      const { publicKey } = await getVapidPublicKey();
      const sub = await subscribe(publicKey);
      await saveSubscription({ data: { ...sub, device_label: deviceLabel() } });
      healedEndpoint = sub.endpoint;
    }
    setStatus('ok');
    if (lastRestUntil > Date.now()) { scheduledUntil = 0; syncRestServerPush(lastRestUntil); }
    return true;
  } catch { setStatus('error'); return false; }
}

/** Agenda o envio pelo servidor (vale com o app fechado). Silencioso se não houver conta ou aparelho ativado. */
export function syncRestServerPush(restUntil: number): void {
  if (typeof window === 'undefined') return;
  lastRestUntil = restUntil;
  if (!('Notification' in window) || (isIOS() && !isStandalone())) { if (restUntil > Date.now()) setStatus('unsupported'); if (!restUntil || restUntil <= Date.now()) pendingVariant = null; return; }
  if (Notification.permission !== 'granted') { if (restUntil > Date.now()) setStatus('no-permission'); if (!restUntil || restUntil <= Date.now()) pendingVariant = null; return; }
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
    // Este aparelho precisa estar inscrito E salvo no servidor; inscrição que o
    // servidor perdeu (expirou, banco limpo) é salva de novo aqui, sem pedir nada.
    let local = await currentSubscription().catch(() => null);
    // Permissão já concedida mas inscrição sumiu (expirou/limpou): reinscreve
    // em silêncio, sem esperar a pessoa tocar em "Ativar aviso" de novo.
    if (!local && swAllowed() && pushSupported()) {
      try {
        const { publicKey } = await getVapidPublicKey();
        local = await subscribe(publicKey);
        await saveSubscription({ data: { ...local, device_label: deviceLabel() } });
        healedEndpoint = local.endpoint;
      } catch { local = null; }
    }
    if (local && healedEndpoint !== local.endpoint) {
      try { await saveSubscription({ data: { ...local, device_label: deviceLabel() } }); healedEndpoint = local.endpoint; } catch { /* sem conta: o agendamento abaixo falha e vira 'error' */ }
    }
    const r = await scheduleRestPush({ data: { seconds: Math.max(5, seconds), origin: window.location.origin, variant } });
    setStatus(local && r.devices > 0 ? 'ok' : 'no-device');
  }).catch(() => { if (scheduledUntil === restUntil) scheduledUntil = 0; setStatus('error'); });
}
