// Agregar al final de sw.js (prototipo Dexter): recibir el aviso y abrir la app al tocarlo.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'Eateries Pro', body: e.data && e.data.text() }; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'Eateries Pro', { body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tipo || 'aviso', renotify: true, data: { url: d.url || './' } }),
    self.navigator && self.navigator.setAppBadge ? self.navigator.setAppBadge(1).catch(() => {}) : null,
  ]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) { if (w.url.startsWith(self.registration.scope)) { w.navigate(url); return w.focus(); } }
    return clients.openWindow(url);
  }));
});
