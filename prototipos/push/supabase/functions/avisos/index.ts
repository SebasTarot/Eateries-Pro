// Eateries Pro · Edge Function "avisos" (prototipo Dexter, 9 dic 2026).
// Secretos (Supabase → Edge Functions → Secrets): VAPID_PRIVATE_JWK, CLAVE_ENVIO. SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya vienen.
// Modos (POST JSON, header x-clave = CLAVE_ENVIO):
//   {modo:"cargar", avisos:[{para,tipo,titulo,texto,url,enviar_desde}]}  ← lo llama el motor después de la matinal
//   {modo:"pendientes"}                                                  ← lo llama pg_cron cada 15 min
import { createClient } from "npm:@supabase/supabase-js@2";
import { buildPushHTTPRequest } from "npm:@pushforge/builder";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const TOPE_DIA = 3; // máximo de avisos por persona por día: no quemar el canal

Deno.serve(async (req) => {
  if (req.method !== "POST" || req.headers.get("x-clave") !== Deno.env.get("CLAVE_ENVIO")) return new Response("no", { status: 401 });
  const b = await req.json();
  if (b.modo === "cargar") {
    const { error } = await db.from("avisos").insert(b.avisos);
    if (b.perfiles) await db.from("perfiles_push").upsert(b.perfiles); // [{perfil, prueba}] desde CODIGOS (solo hashes)
    return Response.json({ ok: !error, error });
  }
  const { data: pend } = await db.from("avisos").select("*").is("enviado", null).lte("enviar_desde", new Date().toISOString()).limit(200);
  let enviados = 0, caidas = 0;
  for (const a of pend ?? []) {
    let q = db.from("suscripciones").select("*").eq("activa", true);
    if (a.para === "todos_ev") q = q.like("perfil", "r%"); else if (a.para === "todos_sv") q = q.in("perfil", ["g_maynor", "g_luispe"]); else q = q.eq("perfil", a.para);
    const { data: subs0 } = await q;
    const { data: pf } = await db.from("perfiles_push").select("*");
    const ok = new Map((pf ?? []).map((x) => [x.perfil, x.prueba]));
    const subs = (subs0 ?? []).filter((s) => ok.get(s.perfil) === s.prueba); // descarta suscripciones sin PIN válido
    for (const s of subs) {
      const hoy = new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10);
      const { count } = await db.from("avisos_log").select("*", { count: "exact", head: true }).eq("endpoint", s.endpoint).eq("dia", hoy);
      if ((count ?? 0) >= TOPE_DIA) continue;
      const { endpoint, headers, body } = await buildPushHTTPRequest({
        privateJWK: Deno.env.get("VAPID_PRIVATE_JWK")!,
        subscription: { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        message: { payload: { title: a.titulo, body: a.texto, url: a.url, tipo: a.tipo }, adminContact: "mailto:avisos@eateries.pro", options: { ttl: 6 * 3600, urgency: "normal", topic: a.tipo } },
      });
      const r = await fetch(endpoint, { method: "POST", headers, body });
      if (r.status === 404 || r.status === 410) { await db.from("suscripciones").update({ activa: false }).eq("endpoint", s.endpoint); caidas++; continue; }
      if (r.ok) { enviados++; await db.from("avisos_log").insert({ endpoint: s.endpoint, dia: hoy, aviso: a.id }); }
    }
    await db.from("avisos").update({ enviado: new Date().toISOString() }).eq("id", a.id);
  }
  return Response.json({ ok: true, avisos: pend?.length ?? 0, enviados, caidas });
});
