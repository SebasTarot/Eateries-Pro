// Eateries Pro · service worker. SIEMPRE red primero (app y datos): al abrirla trae lo último.
// Solo si no hay señal usa la última copia guardada.
const V = 'eateries-pro-202612111049';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'pepsi.png', 'salutaris.png', 'mo_adrenalina.png', 'mo_gatorade.png', 'mo_lipton.png', 'mo_salutaris.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(s => new Request(s, {cache: 'reload'})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== 'eateries-herr').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Herramientas con versión (?v=): el archivo no cambia nunca bajo esa versión, así que se sirve de la copia guardada.
  if (/\/data\/herr(_sv)?\.json$/.test(u.pathname) && u.searchParams.get('v')) {
    e.respondWith(caches.open('eateries-herr').then(c => c.match(e.request).then(m => m || fetch(e.request).then(r => {
      if (r.ok) { c.keys().then(ks => ks.forEach(k => { const ku = new URL(k.url); if (ku.pathname === u.pathname && k.url !== e.request.url) c.delete(k); })); c.put(e.request, r.clone()); }
      return r;
    }))));
    return;
  }
  const key = u.origin + u.pathname;
  e.respondWith(fetch(e.request, {cache: 'no-store'})
    .then(r => { if (r.ok) { const cp = r.clone(); caches.open(V).then(c => c.put(key, cp)); } return r; })
    .catch(() => caches.open(V).then(c => c.match(key).then(m => m || c.match(e.request, {ignoreSearch: true})))));
});
