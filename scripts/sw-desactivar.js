/*
 * Emergencia: desactiva el service worker en todos los teléfonos.
 *
 * Copiar este archivo sobre public/sw.js y desplegar. Cada teléfono lo descarga al abrir la app,
 * borra las cachés, se da de baja y recarga. Quitar también el registro en src/components/pwa/PwaStatus.tsx.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
    await self.registration.unregister();
    for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url);
  })());
});
