/* CIRCLE service worker v16: Web Push notifications + offline shell fallback.
   Network-first so the APK/website never run stale JS after an update;
   the version bump + cache purge below clears any older cached shell. */
const SW_VERSION = 'circle-v16';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(SW_VERSION).then(cache =>
    cache.addAll(['/','/index.html','/circle.css?v=16','/app.js?v=16','/app-v4.js?v=16','/app-v5.js?v=16','/app-v7.js?v=16','/app-v8.js?v=16','/manifest.json','/logo.svg']).catch(() => {})));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== SW_VERSION).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('push', event => {
  let data = { title: 'CIRCLE', body: 'You have a new notification', url: '/' };
  try { data = { ...data, ...event.data.json() }; } catch (e) {}
  event.waitUntil(self.registration.showNotification(data.title, {
    body: data.body,
    icon: '/icon-512.png',
    badge: '/icon-512.png',
    data: { url: data.url || '/' }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const client of list) {
      if ('focus' in client) { client.navigate(url); return client.focus(); }
    }
    return clients.openWindow(url);
  }));
});
self.addEventListener('fetch', event => {
  // Network-first for pages/assets so users always get the latest CIRCLE;
  // API/media requests are never cached by the worker. Offline fallback is
  // ONLY for page navigations — serving cached HTML for a JS/CSS request
  // would break the app with a syntax error.
  if (event.request.method !== 'GET') return;
  // Offline mode: feed/profile/explore GETs are stale-while-revalidate, so
  // the last loaded feed opens without internet and refreshes when back.
  if (/\/api\/(feed|users|trending|live-rooms|shop|events|communities)(\?|$|\/)/.test(event.request.url)) {
    event.respondWith((async () => {
      const cache = await caches.open(SW_VERSION + '-api');
      const cached = await cache.match(event.request);
      const network = fetch(event.request).then(res => {
        if (res.ok) cache.put(event.request, res.clone());
        return res;
      }).catch(() => cached || Response.error());
      return cached || network;
    })());
    return;
  }
  if (event.request.url.includes('/api/')) return;
  event.respondWith(fetch(event.request).catch(() => {
    if (event.request.mode === 'navigate') return caches.match('/');
    return Response.error();
  }));
});
