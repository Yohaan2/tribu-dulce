/*
 * Service worker de Tribu Dulce.
 *
 *   /_next/static/*      caché primero (el nombre del archivo cambia con cada versión)
 *   iconos y logo        copia guardada y actualización detrás
 *   pantallas (HTML)     siempre red; sin conexión, offline.html
 *   /api/* y el resto    no se tocan: nunca se guardan datos del negocio
 *
 * Para desactivarlo, ver scripts/sw-desactivar.js. Borrar este archivo no basta.
 */
const STATIC_CACHE = 'static-v1';
const ASSETS_CACHE = 'assets-v1';
const OFFLINE_PAGE = '/offline.html';
const MAX_STATIC_FILES = 150;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(ASSETS_CACHE).then((cache) => cache.addAll([OFFLINE_PAGE, '/icon-192x192.png'])));
  // Puede activarse enseguida: no guarda pantallas, así que no mezcla versiones
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => ![STATIC_CACHE, ASSETS_CACHE].includes(name)).map((name) => caches.delete(name)));
    await self.registration.navigationPreload?.enable();
    await self.clients.claim();
  })());
});

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    // Los archivos de versiones viejas salen primero
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_STATIC_FILES)).map((key) => cache.delete(key)));
  }
  return response;
}

async function staleWhileRevalidate(event) {
  const cache = await caches.open(ASSETS_CACHE);
  const cached = await cache.match(event.request);
  const update = fetch(event.request).then(async (response) => {
    if (response.ok) await cache.put(event.request, response.clone());
    return response;
  });
  if (!cached) return update;
  event.waitUntil(update.catch(() => {}));
  return cached;
}

async function networkOrOffline(event) {
  try {
    return (await event.preloadResponse) || (await fetch(event.request));
  } catch {
    return (await caches.match(OFFLINE_PAGE)) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') event.respondWith(networkOrOffline(event));
  else if (url.pathname.startsWith('/_next/static/')) event.respondWith(cacheFirst(request));
  else if (/^\/[\w-]+\.(png|ico)$/.test(url.pathname)) event.respondWith(staleWhileRevalidate(event));
});
