const CACHE_NAME = 'nocturne-assets-v1';

const PRECACHE_FONTS = [
  '/fonts/RokhFaNum-Bold.woff2',
  '/fonts/Morabba-Black.woff2',
  '/fonts/Morabba-Bold.woff2',
  '/fonts/ModamFaNumWeb-Regular.woff2',
  '/fonts/ModamFaNumWeb-Medium.woff2',
  '/fonts/ModamFaNumWeb-Bold.woff2',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_FONTS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('nocturne-') && k !== CACHE_NAME && k !== 'nocturne-media-v1')
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const isFont = url.origin === self.location.origin && url.pathname.startsWith('/fonts/');
  const isPlateImage = url.hostname === 'images.higgs.ai';
  const isMedia = url.hostname === 'd8j0ntlcm91z4.cloudfront.net';

  if (!isFont && !isPlateImage) {
    // Let CacheStorage handle CloudFront videos via assetCache.ts without interfering with Range requests
    if (!isMedia || req.headers.has('range')) return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req, { ignoreVary: true });
      if (cached) return cached;

      try {
        const res = await fetch(req);
        if (res && (res.ok || res.type === 'opaque')) {
          cache.put(req, res.clone()).catch(() => {});
        }
        return res;
      } catch {
        return cached || Response.error();
      }
    })
  );
});
