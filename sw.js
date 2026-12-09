// Eateries Pro · service worker. La app (cáscara) se guarda para abrir sin señal; los datos se piden frescos y, si no hay señal, se usa la última copia.
const V = 'eateries-pro-202612081945';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'pepsi.png', 'salutaris.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/data/')) { // datos: red primero, copia si no hay señal
    e.respondWith(fetch(e.request, {cache: 'no-store'}).then(r => { const cp = r.clone(); caches.open(V + '-data').then(c => c.put(e.request.url.split('?')[0], cp)); return r; })
      .catch(() => caches.open(V + '-data').then(c => c.match(e.request.url.split('?')[0]))));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
