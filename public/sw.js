// Bump the version when offline.html changes.
const PREFIX = 'oneclick-offline-';
const CACHE = `${PREFIX}v1`;
const OFFLINE = '/offline.html';

self.addEventListener('push', (event) => {
  event.waitUntil(self.registration.showNotification('OneClickCredentials', {
    body: event.data?.text() || 'You have a new update.',
    icon: '/pwa/192.png',
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = new URL('/dashboard/transactions', self.location.origin).href;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const tracker = windows.find((client) => client.url === url);
    if (tracker) return tracker.focus();
    return self.clients.openWindow(url);
  })());
});

self.addEventListener('install', (event) => {
  const page = new Request(new URL(OFFLINE, self.location.origin), {
    credentials: 'omit',
    redirect: 'error',
    cache: 'reload',
  });
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(page)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(PREFIX) && name !== CACHE)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const { origin, pathname } = new URL(request.url);
  if (origin !== self.location.origin || pathname === '/api' || pathname.startsWith('/api/')) {
    return;
  }

  // Preserve server responses, including sign-in redirects and error statuses.
  event.respondWith(fetch(request).catch(async (error) => {
    const cache = await caches.open(CACHE);
    const fallback = await cache.match(OFFLINE);
    if (!fallback) throw error;
    return fallback;
  }));
});
