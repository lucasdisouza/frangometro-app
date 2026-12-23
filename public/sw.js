// Frangômetro: service worker SÓ de notificações (sem cache de páginas).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = { title: 'Frangômetro', body: 'Lembrete do Rael.', path: '/' };
  try { d = { ...d, ...e.data.json() }; } catch (_) { /* payload vazio */ }
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: '/icons/rael-192.png', badge: '/icons/rael-192.png', tag: d.tag || 'frangometro-lembrete', renotify: d.tag === 'frangometro-descanso' || String(d.tag || '').startsWith('frangometro-pedido-amizade-') || String(d.tag || '').startsWith('frangometro-amizade-aceita-'), vibrate: d.tag === 'frangometro-descanso' ? [700, 300, 700, 300, 1200] : undefined, data: { path: d.path } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const path = (e.notification.data && e.notification.data.path) || '/';
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if ('focus' in c) { await c.navigate(path).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(path);
  })());
});
