"""Eateries Pro · arma los avisos del día después de la matinal y los carga en Supabase (prototipo Dexter, 9 dic 2026).
Uso:  python3 push_avisos.py [--enviar]     (sin --enviar solo imprime lo que mandaría)
Lee:  matinal/app_ev/data.json (mismos números de la matinal), pwa/CODIGOS_CONFIDENCIAL.json, pwa/PUSH_CONFIDENCIAL.json, ANALITICA (url).
Avisos:
  1. FICHA (7:45 GT, a cada EV): "Tu ficha de hoy ya está" + su número de Colas del día.
  2. AYER EN ROJO (7:45 GT, solo a quien quedó bajo su Nec. de Colas ayer; va en el mismo aviso de ficha para no mandar 2).
  3. COACHING SV (12:00 GT, a Maynor y a Luis Pedro): la ruta de su grupo con peor tendencia de Colas que NO se llamó ayer.
  4. CIERRE SV (16:00 GT, solo días de pico): 1 pregunta corta sobre la misma ruta.
Dato = MP de la mañana (no hay venta en vivo): el texto lo dice.
"""
import json, sys, hashlib, datetime, urllib.request, pathlib
BASE = pathlib.Path(__file__).resolve().parents[3]          # .../matinal
D = json.load(open(BASE / 'app_ev/data.json'))
COD = json.load(open(BASE / 'pwa/CODIGOS_CONFIDENCIAL.json'))
EST = BASE / 'estado/push_coaching.json'                   # qué ruta se llamó cada día (para rotar)
PICO = {'2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'}
SV = {'Maynor': 'g_maynor', 'Luis Pedro': 'g_luispe'}
num = lambda s: float(str(s).replace(',', '').replace('%', '') or 0)
hoy = D['fecha']
gt = lambda hh: f'{hoy}T{hh}:00-06:00'

def avisos():
    av = []
    for ruta, r in D['rutas'].items():
        c = r['vol']['colas']
        txt = f"Hoy necesitás {c['nec']} cajas de Colas (al 120%). Vas {c['alc']}."
        if num(c['ayer']) < num(c['nec']):
            txt = f"Ayer hiciste {c['ayer']} cajas de Colas y necesitabas {c['nec']}. Hoy toca recuperar: {c['nec']} cajas."
        av.append(dict(para='r' + ruta, tipo='ficha', titulo=f"{r['ev']}, tu ficha de hoy ya está", texto=txt, url=f'./#r{ruta}', enviar_desde=gt('07:45')))
    prev = json.load(open(EST)) if EST.exists() else {}
    ayer_llamadas = set(prev.get('ultimo', {}).values())
    hoy_llamadas = {}
    for nombre, perfil in SV.items():
        grupo = [(k, r) for k, r in D['rutas'].items() if r['sv'] == nombre]
        cand = sorted(grupo, key=lambda kr: (num(kr[1]['vol']['colas']['tend']), -num(kr[1]['vol']['colas']['falt'])))
        k, r = next((x for x in cand if x[0] not in ayer_llamadas), cand[0])
        c = r['vol']['colas']; hoy_llamadas[perfil] = k
        o = r['ori'][1]['unidad'] if len(r.get('ori', [])) > 1 else ''
        av.append(dict(para=perfil, tipo='coaching', titulo=f"Llamá a {r['ev']} y cobrale las orientaciones de hoy",
            texto=(f"La más atrasada de tu grupo en Colas (tend. {c['tend']}, Nec. {c['nec']}/día). "
                   f"Preguntale: ¿cuántas cajas lleva? ¿cuántos clientes de pico visitó? ¿qué le falta para sus {c['nec']}? Dato: MP de la mañana.")[:240],
            url=f'./#r{k}', enviar_desde=gt('12:00')))
        if hoy in PICO:
            av.append(dict(para=perfil, tipo='coaching', titulo=f"Cierre del día: {r['ev']}",
                texto=f"¿{r['ev']} confirmó sus pedidos de pico? Si no llega a {c['nec']} cajas, que asegure 2 clientes más antes de liquidar.", url=f'./#r{k}', enviar_desde=gt('16:00')))
    return av, hoy_llamadas

def perfiles():
    out = []
    for k, v in COD.items():
        if not isinstance(v, dict) or 'codigo' not in v: continue
        perfil = ('r' + k) if k.isdigit() else k
        out.append(dict(perfil=perfil, prueba=hashlib.sha256(f"{perfil}:{v['codigo']}".encode()).hexdigest()))
    return out

if __name__ == '__main__':
    av, llamadas = avisos()
    for a in av: print(a['enviar_desde'][11:16], a['para'].ljust(8), '|', a['titulo'], '|', a['texto'])
    if '--enviar' in sys.argv:
        P = json.load(open(BASE / 'pwa/PUSH_CONFIDENCIAL.json')); A = json.load(open(BASE / 'pwa/ANALITICA_CONFIDENCIAL.json'))
        req = urllib.request.Request(A['url'] + '/functions/v1/avisos', method='POST', headers={'Content-Type': 'application/json', 'x-clave': P['clave_envio']},
                                     data=json.dumps({'modo': 'cargar', 'avisos': av, 'perfiles': perfiles()}).encode())
        print(urllib.request.urlopen(req, timeout=30).read().decode())
        json.dump({'ultimo': llamadas, 'fecha': hoy}, open(EST, 'w'))
