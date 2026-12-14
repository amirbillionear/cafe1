const MEDIA_CACHE = 'nocturne-media-v1';

const videoBlobMap = new Map<string, string>();
const inflightVideoMap = new Map<string, Promise<string>>();

export function registerAssetServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  window.addEventListener(
    'load',
    () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    },
    { once: true }
  );
}

export function getCachedVideoBlobUrl(rawUrl: string): string | undefined {
  return videoBlobMap.get(rawUrl);
}

export async function tryGetDiskCachedVideoBlobUrl(rawUrl: string): Promise<string | undefined> {
  const mem = videoBlobMap.get(rawUrl);
  if (mem) return mem;
  if (typeof window === 'undefined' || !('caches' in window)) return undefined;
  try {
    const cache = await caches.open(MEDIA_CACHE);
    const cached = await cache.match(rawUrl);
    if (!cached) return undefined;
    const blob = await cached.blob();
    const blobUrl = URL.createObjectURL(blob);
    videoBlobMap.set(rawUrl, blobUrl);
    return blobUrl;
  } catch {
    return undefined;
  }
}

export async function cacheVideoToMemory(rawUrl: string): Promise<string> {
  const existing = videoBlobMap.get(rawUrl);
  if (existing) return existing;

  const inflight = inflightVideoMap.get(rawUrl);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      if ('caches' in window) {
        const cache = await caches.open(MEDIA_CACHE);
        const cached = await cache.match(rawUrl);
        if (cached) {
          const blob = await cached.blob();
          const blobUrl = URL.createObjectURL(blob);
          videoBlobMap.set(rawUrl, blobUrl);
          return blobUrl;
        }
        const res = await fetch(rawUrl, { mode: 'cors', credentials: 'omit' });
        if (res.ok) {
          await cache.put(rawUrl, res.clone()).catch(() => {});
          const blob = await res.blob();
          const blobUrl = URL.createObjectURL(blob);
          videoBlobMap.set(rawUrl, blobUrl);
          return blobUrl;
        }
      } else {
        const res = await fetch(rawUrl, { mode: 'cors', credentials: 'omit' });
        if (res.ok) {
          const blob = await res.blob();
          const blobUrl = URL.createObjectURL(blob);
          videoBlobMap.set(rawUrl, blobUrl);
          return blobUrl;
        }
      }
    } catch {
      // Fall back to direct URL if fetch/CacheStorage fails
    }
    return rawUrl;
  })();

  inflightVideoMap.set(rawUrl, task);
  try {
    return await task;
  } finally {
    inflightVideoMap.delete(rawUrl);
  }
}

export function preloadImageDecode(url: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    if (typeof img.decode === 'function') {
      img.decode().then(resolve).catch(resolve);
    } else {
      img.onload = () => resolve();
      img.onerror = () => resolve();
    }
  });
}
