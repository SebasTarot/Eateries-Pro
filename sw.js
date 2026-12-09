// Eateries Pro · service worker. SIEMPRE red primero (app y datos): al abrirla trae lo último.
// Solo si no hay señal usa la última copia guardada.
const V = 'eateries-pro-202612082003';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'pepsi.png', 'salutaris.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(s => new Request(s, {cache: 'reload'})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = u.origin + u.pathname;
  e.respondWith(fetch(e.request, {cache: 'no-store'})
    .then(r => { if (r.ok) { const cp = r.clone(); caches.open(V).then(c => c.put(key, cp)); } return r; })
    .catch(() => caches.open(V).then(c => c.match(key).then(m => m || c.match(e.request, {ignoreSearch: true})))));
});
