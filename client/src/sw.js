/* Offline whiteboard. Built by offline() in vite.config.js, which fills in the two constants. */
const VERSION = __VERSION__;
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  // No skipWaiting: tabs still running the previous build keep their own cached files.
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('miv-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function cacheFirst(request) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  // A missing file comes back as index.html (SPA fallback): never store that under an asset URL.
  if (res.ok && !res.headers.get('content-type')?.includes('text/html')) await cache.put(request, res.clone());
  return res;
}

const networkFirst = (request, fallback) =>
  fetch(request).catch(async () => (await (await caches.open(VERSION)).match(fallback)) ?? Response.error());

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || /^\/(api|files)\//.test(url.pathname)) return;
  if (request.mode === 'navigate') event.respondWith(networkFirst(request, '/index.html'));
  else if (/^\/(assets|fonts)\//.test(url.pathname)) event.respondWith(cacheFirst(request));
  else event.respondWith(networkFirst(request, request));
});
