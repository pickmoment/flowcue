const entries = __ENTRIES__;
const cachePrefix = 'flowcue:' + self.registration.scope + ':';
const cacheName = cachePrefix + '__VERSION__';
const indexUrl = new URL('index.html', self.registration.scope).href;
const assetDirectory = new URL('assets/', self.registration.scope).href;
const precachedUrls = new Set(entries.map(({ path }) => new URL(path, self.registration.scope).href));

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      try {
        const requests = entries.map(
          ({ path, integrity }) =>
            new Request(new URL(path, self.registration.scope), {
              cache: 'reload',
              credentials: 'same-origin',
              integrity,
            }),
        );
        await cache.addAll(requests);
      } catch (error) {
        await caches.delete(cacheName);
        throw error;
      }
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // The previous build can still have open pages requesting its hashed assets.
      const versions = (await caches.keys()).filter((key) => key.startsWith(cachePrefix));
      const older = versions.slice(0, versions.indexOf(cacheName));
      await Promise.all(older.slice(0, -1).map((key) => caches.delete(key)));
      // Keep the previous bundle for open tabs, but retire the pre-rendered guides.
      if (older.length) {
        const prior = await caches.open(older[older.length - 1]);
        const guides = new URL('guides/', self.registration.scope).href;
        await Promise.all(
          (await prior.keys()).filter((r) => r.url.startsWith(guides)).map((r) => prior.delete(r)),
        );
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'ACTIVATE_UPDATE' && event.source?.url?.startsWith(self.registration.scope)) {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;

  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  const isAppEntry = url.href === self.registration.scope || url.href === indexUrl;
  if (request.mode === 'navigate' && isAppEntry) {
    event.respondWith((async () => (await caches.match(indexUrl, { cacheName })) ?? fetch(request))());
    return;
  }

  if (precachedUrls.has(url.href) || url.href.startsWith(assetDirectory)) {
    event.respondWith(
      (async () => {
        const current = await caches.match(url.href, { cacheName });
        if (current) return current;

        if (url.href.startsWith(assetDirectory)) {
          const versions = await caches.keys();
          for (const version of versions.reverse()) {
            if (!version.startsWith(cachePrefix) || version === cacheName) continue;
            const previous = await caches.match(url.href, { cacheName: version });
            if (previous) return previous;
          }
        }
        return fetch(request);
      })(),
    );
  }
});
