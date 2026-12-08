/** Restrict push delivery to browser push services, never arbitrary subscriber URLs. */
export function validatedPushEndpoint(value: string): string {
  const url = new URL(value);
  const host = url.hostname.toLowerCase();
  const allowed = host === 'fcm.googleapis.com' || host === 'updates.push.services.mozilla.com'
    || host === 'web.push.apple.com' || host.endsWith('.push.apple.com')
    || host === 'wns.windows.com' || host.endsWith('.wns.windows.com');
  if (!allowed || url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) {
    throw new Error('Serviço de notificações inválido.');
  }
  return url.href;
}