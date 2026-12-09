// Agregar a index.html (prototipo Dexter): tarjeta "Activar avisos" en Hoy, después del PIN.
// En iPhone solo aparece si la app está instalada en la pantalla de inicio (iOS 16.4+); si no, enseña cómo instalarla.
const VAPID_PUB = '__VAPID_PUB__';
const b64uBytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
function estadoAvisos() {
  const ios = /iPhone|iPad/.test(navigator.userAgent), instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return ios && !instalada ? 'instalar' : 'no';
  if (Notification.permission === 'granted') return 'activos';
  if (Notification.permission === 'denied') return 'bloqueados';
  return 'pedir';
}
async function activarAvisos(perfil, pin) {            // SIEMPRE desde el toque del botón (iOS lo exige)
  const p = await Notification.requestPermission(); if (p !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(VAPID_PUB) });
  const j = sub.toJSON();
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(perfil + ':' + pin));
  const prueba = [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
  await fetch(SB.url + '/rest/v1/suscripciones', { method: 'POST', headers: { ...sbH(), Prefer: 'return=minimal,resolution=ignore-duplicates' },
    body: JSON.stringify({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, perfil, prueba, equipo: /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : 'Android' }) });
  log('avisos', 'activados');
  return true;
}
// Al abrir la app: limpiar el globito del ícono.
if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
