// Service worker de Koma Studio: la aplicación funciona sin conexión. Lo genera vite.config.ts al
// compilar, con la lista exacta de ficheros y una versión: si cambia algo, cambia este fichero y el
// navegador instala la versión nueva, que espera a que el usuario pulse «Actualizar».
// Los cómics no pasan por aquí: se leen del disco con la API de ficheros y nunca se descargan.
// El motor y los modelos de OCR (ocr/) no se guardan al instalar: la aplicación los instala aparte
// cuando hacen falta, en su propia caché, y desde ahí se sirven igual (caches.match mira en todas).
const VERSION = '__VERSION__';
const ASSETS = __ASSETS__;
const CACHE = `koma-studio-${VERSION}`;
const scoped = (path) => new URL(path, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS.map(scoped))));
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('koma-studio-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // La aplicación es una sola página: cualquier navegación (también «Abrir con») sirve index.html.
  if (req.mode === 'navigate') {
    event.respondWith(caches.match(scoped('./'), { ignoreVary: true }).then((hit) => hit ?? fetch(req)));
    return;
  }
  // ignoreVary: los scripts de módulo se piden con cabecera Origin y la copia guardada no la llevaba.
  event.respondWith(caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit ?? fetch(req)));
});
