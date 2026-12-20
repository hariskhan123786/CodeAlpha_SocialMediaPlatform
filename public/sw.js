/* CIRCLE service worker v12: Web Push notifications + offline shell fallback.
   Network-first so the APK/website never run stale JS after an update;
   the version bump + cache purge below clears any older cached shell. */
const SW_VERSION = 'circle-v12';
self.addEventListener('install', event => { self.skipWaiting(); });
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
  // API/media requests are never cached by the worker.
  if (event.request.method !== 'GET' || event.request.url.includes('/api/')) return;
  event.respondWith(fetch(event.request).catch(() => caches.match('/')));
});
