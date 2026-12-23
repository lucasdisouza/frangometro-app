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

// Cache local SÓ de arquivo imutável/estático: assets com hash no nome,
// imagens de exercício, prints das Novidades, Rael e ícones. Página, API e
// dado da pessoa NUNCA entram — versão nova sempre chega pela rede.
const CACHE_LOCAL = 'frango-local-v1';
const cacheavel = url =>
  url.origin === self.location.origin
    ? /^\/(assets|exercises|novidades|rael|icons)\//.test(url.pathname)
    : url.hostname === 'raw.githubusercontent.com' && url.pathname.startsWith('/yuhonas/free-exercise-db/');
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (!cacheavel(url)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE_LOCAL);
    const hit = await cache.match(e.request);
    if (hit) return hit;
    const res = await fetch(e.request);
    if (res.ok || res.type === 'opaque') cache.put(e.request, res.clone()).catch(() => {});
    return res;
  })());
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith('frango-local-') && k !== CACHE_LOCAL).map(k => caches.delete(k)));
})()));
