// Service worker: notificações + cache local de arquivo estático (sw.js).
// Registra no ocioso em produção (sem pedir permissão de notificação);
// a inscrição push continua só quando a pessoa toca "Ativar lembretes".
export const isStandalone = () => typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
export const isIOS = () => typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
export const isAndroid = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export function swAllowed() {
  if (!import.meta.env.PROD) return false;
  if (new URLSearchParams(location.search).get('sw') === 'off') return false;
  try { if (window.self !== window.top) return false; } catch { return false; }
  return true;
}
const toKey = (b64: string) => { const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4)); return Uint8Array.from(s, c => c.charCodeAt(0)); };
export async function subscribe(publicKey: string) {
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  // Sempre descarta a inscrição antiga (pode estar expirada ou ter sido feita com outra chave) e cria uma nova.
  const old = await reg.pushManager.getSubscription();
  if (old) { try { await old.unsubscribe(); } catch { /* segue e tenta criar a nova */ } }
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(publicKey) });
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  return { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth };
}
/** Remove a inscrição push deste navegador (usado ao desativar o aparelho). */
export async function dropSubscription() { try { const reg = await navigator.serviceWorker.getRegistration('/sw.js'); await (await reg?.pushManager.getSubscription())?.unsubscribe(); } catch { /* nada a remover */ } }
export async function currentEndpoint() { if (!pushSupported()) return null; const reg = await navigator.serviceWorker.getRegistration('/sw.js'); return (await reg?.pushManager.getSubscription())?.endpoint ?? null; }
/** Inscrição push completa deste aparelho (para salvar de novo no servidor se ele a perdeu). */
export async function currentSubscription() { if (!pushSupported()) return null; const reg = await navigator.serviceWorker.getRegistration('/sw.js'); const sub = await reg?.pushManager.getSubscription(); if (!sub) return null; const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }; return { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }; }
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && !swAllowed()) {
  void navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => { if (r.active?.scriptURL.endsWith('/sw.js')) void r.unregister(); }));
}

/** Registra o SW no ocioso pra cache local de imagens/assets; sem permissão nova. */
export function registrarCacheLocal() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !swAllowed()) return;
  const registrar = () => { void navigator.serviceWorker.register('/sw.js').catch(() => undefined); };
  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback;
  if (idle) idle(registrar, { timeout: 4000 }); else window.setTimeout(registrar, 1500);
}
