-- Eateries Pro · NOTIFICACIONES PUSH (prototipo Dexter, 9 dic 2026)
-- Pegar completo en Supabase → SQL Editor → Run. Antes: Database → Extensions → activar pg_cron y pg_net.

-- 1) Suscripciones: la app solo puede INSERTAR (igual que la tabla eventos). Nadie la lee desde afuera.
create table if not exists public.suscripciones (
  endpoint text primary key check (char_length(endpoint) <= 600),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 60),
  perfil text not null check (char_length(perfil) <= 20),        -- r190102 · g_maynor · g_luispe · jefe (mismas llaves que CODIGOS)
  equipo text check (char_length(equipo) <= 40),                  -- iPhone / Android
  prueba text not null check (char_length(prueba) = 64),           -- SHA-256(perfil + ':' + PIN): sin el PIN no se puede suscribir a nombre de otro
  ts timestamptz not null default now(),
  activa boolean not null default true
);
alter table public.suscripciones enable row level security;
revoke all on public.suscripciones from anon, authenticated;
grant insert on public.suscripciones to anon;
drop policy if exists solo_insertar on public.suscripciones;
create policy solo_insertar on public.suscripciones for insert to anon with check (true);

-- 2) Cola de avisos (la llena el motor después de la matinal; la Edge Function los manda a su hora).
create table if not exists public.avisos (
  id bigint generated always as identity primary key,
  para text not null,               -- perfil destino (r193101, g_maynor, todos_ev, todos_sv)
  tipo text not null,               -- ficha · coaching · ayer_rojo · incentivo · pico
  titulo text not null check (char_length(titulo) <= 80),
  texto text not null check (char_length(texto) <= 240),
  url text default './',
  enviar_desde timestamptz not null default now(),
  enviado timestamptz
);
alter table public.avisos enable row level security;
revoke all on public.avisos from anon, authenticated;   -- solo la Edge Function (service role) la toca

-- 3) Corrida automática cada 15 min de 6:00 a 18:00 hora Guatemala (UTC-6 = 12:00 a 00:00 UTC):
--    manda lo que ya tocó (ej. coaching SV con enviar_desde = 12:00).
--    Reemplaza TU-PROYECTO y CLAVE-DE-ENVIO (está en PUSH_CONFIDENCIAL.json, campo clave_envio).
select cron.schedule('eateries-avisos', '*/15 12-23 * * 1-6', $$
  select net.http_post(
    url := 'https://TU-PROYECTO.supabase.co/functions/v1/avisos',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-clave', 'CLAVE-DE-ENVIO'),
    body := jsonb_build_object('modo', 'pendientes')
  );
$$);

-- 4) Bitácora de envíos (para el tope por día y para medir).
create table if not exists public.avisos_log (
  id bigint generated always as identity primary key,
  endpoint text not null, dia date not null, aviso bigint, ts timestamptz default now()
);
alter table public.avisos_log enable row level security;
revoke all on public.avisos_log from anon, authenticated;

-- 5) Pruebas válidas por perfil (las carga el motor con la service key; nadie de afuera las lee).
--    Una suscripción solo recibe avisos si su prueba coincide: así nadie con la llave pública se cuelga a avisos ajenos.
create table if not exists public.perfiles_push (perfil text primary key, prueba text not null);
alter table public.perfiles_push enable row level security;
revoke all on public.perfiles_push from anon, authenticated;
