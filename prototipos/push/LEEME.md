# Prototipo: notificaciones push (Dexter, 9 dic 2026)
NO está publicado: GitHub Pages sirve solo `main`. Nada aquí tiene llaves ni datos.
- `push.sql`: tablas `suscripciones` (la app solo inserta), `avisos` (cola), `avisos_log` (tope 3/día), `perfiles_push` (prueba de PIN) + pg_cron cada 15 min.
- `supabase/functions/avisos/index.ts`: Edge Function (Deno + @pushforge/builder): carga avisos y los envía a su hora.
- `sw_push.js`: eventos push y clic del service worker. `app_push.js`: botón "Activar avisos".
- `push_avisos.py`: arma los avisos del día con los números de la matinal (ficha, Ayer en rojo, coaching SV 12:00, cierre 16:00 en días de pico).
