/* Sotto trabajando solo: uno por persona y solo si lo activa. Mira si hay entrenos nuevos, reescribe su propia rutina y avisa.
   El acceso a Hevy se guarda cifrado. Al desactivarlo se borra todo. */
import { motor } from './motor.gen.js';
import { cliente, pideToken, cierra, abre, alea, huella, json, fallo, revisa, marca } from './comun.js';
import { manda, suscripcion } from './avisos.js';
const DIA = 864e5, MIN = 6e4, M = {}, cerebro = S => M[S.lang + S.lb] ||= motor(S.lang === 'en' ? 'en' : 'es', !!S.lb);
const zona = tz => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } catch { return 'Europe/Madrid'; } };
// el motor cuenta días con la hora del reloj: aquí el reloj es UTC, así que se le da la hora local como si lo fuera
const desfase = (tz, t) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(t).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000; };
const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
/* estado que llega de la app: forma conocida y tamaño limitado */
function limpia(x, previo = {}) {
  const S = { ...previo }; x = obj(x); if (JSON.stringify(x).length > 120000) throw fallo('datos', 400);
  if (x.lang === 'es' || x.lang === 'en') S.lang = x.lang; if (typeof x.lb === 'boolean') S.lb = x.lb; if ([0, 1, 2].includes(x.tono)) S.tono = x.tono;
  for (const k of ['pruebas', 'hechos', 'hist']) if (Array.isArray(x[k])) S[k] = x[k].filter(q => q && typeof q === 'object').slice(k === 'hist' ? -40 : 0).slice(0, 40);
  for (const k of ['no', 'rev', 'si', 'dicho']) if (k in x) S[k] = Object.fromEntries(Object.entries(obj(x[k])).filter(([, v]) => Number.isFinite(v)).slice(-200));
  S.lang ||= 'es'; S.lb ??= false; S.tono ??= 1; if (x.P || !S.P) S.P = cerebro(S).sanea(x.P); return S;
}

export class Silencioso {
  constructor(estado, env) { this.d = estado.storage; this.estado = estado; this.env = env; this.cola = Promise.resolve(); }
  // de una en una: el permiso de renovación de Hevy es de un solo uso
  turno(f) { const p = this.cola.then(f, f); this.cola = p.catch(() => {}); return p; }
  async fetch(req) {
    const ruta = new URL(req.url).pathname.slice(1), b = obj(await req.json().catch(() => ({})));
    try {
      if (ruta === 'crea') return json(await this.turno(() => this.crea(b)));
      if (ruta === 'reengancha') return json(await this.turno(() => this.reengancha(b)));
      const k = await this.d.get('llaves'); if (!k || !k.includes(await huella(String(b.k || '')))) throw fallo('sesion', 401);
      if (ruta === 'acceso') return json(await this.turno(() => this.acceso(b.viejo)));
      if (ruta === 'borra') return json(await this.turno(async () => { const t = b.devuelve ? await abre(this.env, await this.d.get('tok')) : null; await this.d.deleteAlarm(); await this.d.deleteAll(); return { ok: true, t }; }));
      if (ruta === 'estado') return json(await this.cuenta());
      if (ruta === 'ajustes') return json(await this.turno(() => this.ajusta(b)));
      if (ruta === 'ahora') return json(await this.turno(async () => { const u = await this.d.get('mano') || 0; if (Date.now() - u > 8000) { await this.d.put('mano', Date.now()); await this.trabaja('mano'); } return this.cuenta(); }));
      if (ruta === 'deshaz') return json(await this.turno(async () => { await this.deshaz(String(b.id || '')); return this.cuenta(); }));
      if (ruta === 'suscribe') { const s = suscripcion(b.sub); if (!s) throw fallo('aviso', 400); const l = (await this.d.get('subs') || []).filter(x => x.endpoint !== s.endpoint); await this.d.put('subs', [...l, s].slice(-5)); return json(await this.cuenta()); }
      if (ruta === 'calla') { await this.d.put('subs', (await this.d.get('subs') || []).filter(x => x.endpoint !== b.endpoint)); return json(await this.cuenta()); }
      if (ruta === 'prueba') { const S = await this.d.get('S'), u = await this.d.get('pru') || 0; if (Date.now() - u < 5000) throw fallo('espera', 429); await this.d.put('pru', Date.now()); return json({ n: await this.envia({ tipo: 'prueba', tit: 'Sotto', txt: cerebro(S).AVISO.prueba()[S.tono] }) }); }
      throw fallo('ruta', 404);
    } catch (e) { if (!e.error) console.error('asistente', e.message); return json({ error: e.error || 'hevy' }, e.status || 500); }
  }
  async crea(b) {
    const k = alea(32), S = limpia(b.S); await this.d.deleteAll();
    await this.d.put({ tok: await cierra(this.env, b.t), llaves: [await huella(k)], S, tz: zona(b.tz), act: [], subs: [], cont: {}, desde: 0 });
    // si la primera lectura falla no se queda a medias: se devuelve el acceso tal como esté
    try { await this.trabaja('alta'); } catch (e) { const t = await abre(this.env, await this.d.get('tok')); await this.d.deleteAlarm(); await this.d.deleteAll(); return { error: e.error || 'hevy', t }; }
    return { k, estado: await this.cuenta() };
  }
  async reengancha(b) { const l = await this.d.get('llaves'); if (!l) return { no: 1 }; const k = alea(32); await this.d.put({ tok: await cierra(this.env, b.t), llaves: [...l, await huella(k)].slice(-6), caido: 0 }); await this.d.setAlarm(Date.now() + 2000); return { k }; }
  async acceso(viejo) {
    let t = await abre(this.env, await this.d.get('tok')); if (!t) throw fallo('sesion', 401);
    if (t.e - Date.now() < 3e5 || viejo && viejo === t.a) { const u = t.u; t = await pideToken(this.env, { grant_type: 'refresh_token', refresh_token: t.r }); t.u ||= u; await this.d.put('tok', await cierra(this.env, t)); }
    return { m: 'oauth', a: t.a, e: t.e, u: t.u };
  }
  async hevy() { return cliente(this.env, await this.acceso(), s => this.acceso(s.a)); }
  async cuenta() { const g = await this.d.get(['S', 'act', 'subs', 'rut', 'ult', 'caido', 'espera']), rut = g.get('rut'); return { activo: true, S: g.get('S'), act: (g.get('act') || []).map(({ antes, ...a }) => ({ ...a, puede: !!antes && !a.des })), subs: (g.get('subs') || []).length, rut: rut ? { t: rut.t, libre: rut.libre || 0 } : null, ult: g.get('ult') || 0, caido: g.get('caido') || 0, pausa: g.get('espera') || '' }; }
  async ajusta(b) {
    const S = limpia(b.S, await this.d.get('S')); await this.d.put('S', S); if (b.tz) await this.d.put('tz', zona(b.tz));
    if (b.reactiva) { const r = await this.d.get('rut'); if (r) await this.d.put('rut', { ...r, libre: 0, fuera: 0 }); await this.d.delete('espera'); }
    // varios cambios seguidos se aplican juntos
    await this.d.put('pend', 1); await this.d.setAlarm(Date.now() + 15000); return this.cuenta();
  }
  async apunta(a) { const l = await this.d.get('act') || []; l.unshift({ id: alea(8), t: Date.now(), ...a }); await this.d.put('act', l.map((x, i) => i < 12 ? x : { ...x, antes: undefined }).slice(0, 60)); }

  /* ---- leer ---- */
  async lee(h) {
    const desde = await this.d.get('desde') || 0, nuevos = [], notas = {}; const ahora = Date.now();
    const pon = async l => { const o = {}; for (const w of l) { const c = M.es0 ||= motor('es', false), q = c.compacta(w); if (!q.a) continue; notas[q.id] = w.description || ''; o['w:' + q.id] = q; } const k = Object.keys(o); for (let i = 0; i < k.length; i += 100) await this.d.put(Object.fromEntries(k.slice(i, i + 100).map(x => [x, o[x]]))); return Object.values(o); };
    if (!desde || ahora - desde > 25 * DIA) {
      let n = 1; for (let p = 1; p <= Math.min(n, 30); p++) { const r = await h.pide(`/v1/workouts?page=${p}&pageSize=10`), l = r.workouts || []; n = r.page_count || 1; await pon(l); if (!l.length || ahora - new Date(l.at(-1).start_time) > 371 * DIA) break; }
    } else {
      let n = 1; const visto = new Set(); for (let p = 1; p <= Math.min(n, 10); p++) { const r = await h.pide(`/v1/workouts/events?page=${p}&pageSize=10&since=${encodeURIComponent(new Date(desde - 6e5).toISOString())}`); n = r.page_count || 1;
        for (const e of r.events || []) { const id = e.type === 'deleted' ? e.id : e.workout?.id; if (!id || visto.has(id)) continue; visto.add(id); const ya = await this.d.get('w:' + id); if (e.type === 'deleted') { if (ya) { await this.d.delete('w:' + id); nuevos.borrado = 1; } } else { const [q] = await pon([e.workout]); if (q && !ya) nuevos.push(q); else if (q && JSON.stringify(q) !== JSON.stringify(ya)) nuevos.borrado = 1; } } }
    }
    await this.d.put('desde', ahora); nuevos.notas = notas; return nuevos;
  }
  async rutinas(h) { const o = []; let n = 1; for (let p = 1; p <= Math.min(n, 12); p++) { const r = await h.pide(`/v1/routines?page=${p}&pageSize=10`); n = r.page_count || 1; o.push(...(r.routines || [])); } return o; }
  async datos(h, C, tz) {
    const W = [...(await this.d.list({ prefix: 'w:' })).values()], R = await this.rutinas(h), viejo = Date.now() - 372 * DIA, fuera = W.filter(w => w.a < viejo); for (const w of fuera) await this.d.delete('w:' + w.id);
    const extra = await this.d.get('extra') || {}, falta = new Set(W.flatMap(w => w.x.map(e => e.id)).filter(i => !C.porId.has(i) && !Array.isArray(C.CAT[i]) && !(i in extra)));
    if (falta.size) { let n = 1; for (let p = 1; p <= Math.min(n, 12) && falta.size; p++) { const r = await h.pide(`/v1/exercise_templates?page=${p}&pageSize=100`); n = r.page_count || 1; for (const e of r.exercise_templates || []) if (falta.delete(e.id)) extra[e.id] = C.fichaH(e); } for (const i of falta) extra[i] = []; await this.d.put('extra', extra); }
    const l = t => t + desfase(tz, t); return { w: W.filter(w => w.a >= viejo).map(w => ({ ...w, a: l(w.a), b: l(w.b) })), r: R.map(C.compactaR), extra };
  }

  /* ---- escribir: solo su rutina, y nunca por encima de un cambio hecho a mano ---- */
  async escribe(h, C, Q, motivo) {
    const S = Q.S; if (!S.P.escribe || !Q.sig) return false; let rut = await this.d.get('rut') || null, r = rut && Q.D.r.find(x => x.id === rut.id);
    if (rut && !r) { if (!rut.fuera) { await this.d.put({ rut: { ...rut, fuera: 1 }, espera: 'borrada' }); await this.apunta({ q: 'borrada' }); } return false; }
    if (r && marca(r.t) !== 'Sotto') { if (!rut.fuera) { await this.d.put({ rut: { ...rut, fuera: 1 }, espera: 'nombre' }); await this.apunta({ q: 'nombre', n: r.t }); } return false; }
    if (!rut) { r = Q.D.r.find(x => marca(x.t) === 'Sotto'); if (r) rut = { id: r.id, t: r.t, f: C.firmaR(r.x) }; }
    if (rut?.fuera) { rut.fuera = 0; await this.d.delete('espera'); }
    const usada = rut && Q.D.w.some(w => w.r === rut.id && w.a > (rut.cu || 0)), s = Q.sig.s, n = C.rutinaS(Q, s, S.tono), f = C.firmaR(C.deRut(n));
    if (rut && !usada) { if (rut.libre) return false; if (rut.f && C.firmaR(r.x) !== rut.f) { await this.d.put('rut', { ...rut, libre: 1 }); await this.apunta({ q: 'mano' }); return false; } }
    if (rut && C.firmaR(r.x) === f && r.t === n.title) { await this.d.put('rut', { ...rut, t: r.t, libre: 0, f }); return true; }
    const b = revisa({ routine: n }, !rut); let id = rut?.id, res;
    try { res = await h.pide('/v1/routines' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', b); } catch (e) { if (e.error === 'limite') { if (await this.d.get('espera') !== 'limite') { await this.d.put('espera', 'limite'); await this.apunta({ q: 'limite' }); } return false; } throw e; }
    let g = Array.isArray(res.routine) ? res.routine[0] : res.routine || res; if (!g?.id || !g.exercises?.length) g = (await this.rutinas(h)).find(x => id ? x.id === id : marca(x.title) === 'Sotto'); if (!g?.id) throw fallo('hevy', 502);
    await this.d.put('rut', { id: g.id, t: n.title, f: C.firmaR(C.compactaR(g).x), cu: Q.hoy, libre: 0 }); if (await this.d.get('espera') === 'limite') await this.d.delete('espera');
    await this.apunta({ q: 'rutina', n: n.title, m: motivo, cam: C.cambiosR(n, r ? r.x : []).slice(0, 12), por: s.ap.slice(0, 3).map(c => ({ t: c.t, d: c.d })), antes: r ? { t: r.t, x: r.x } : null });
    S.hist = [...S.hist.filter(q => !(q.rid === g.id && !Q.D.w.some(w => w.r === g.id && w.a >= q.a))), { a: Q.hoy, base: s.base.id, rid: g.id }].slice(-40);
    for (const c of s.ap) if (C.esPrueba(c) && !S.pruebas.some(p => p.k === c.k) && S.pruebas.length < 3) S.pruebas.push(C.pruebaDe(Q, c));
    return true;
  }
  async deshaz(id) {
    const l = await this.d.get('act') || [], a = l.find(x => x.id === id) || (id === 'ultimo' && l.find(x => x.antes && !x.des)), rut = await this.d.get('rut'); if (!a?.antes || !rut || !a.antes.x.length) throw fallo('nohay', 404);
    const h = await this.hevy(), q = await h.pide('/v1/routines/' + rut.id), r = Array.isArray(q.routine) ? q.routine[0] : q.routine || q; if (marca(r.title) !== 'Sotto') throw fallo('nostrata', 409);
    const C = cerebro(await this.d.get('S')), n = { title: marca(a.antes.t) === 'Sotto' ? a.antes.t : 'Sotto', notes: r.notes || '', exercises: a.antes.x.map(e => ({ exercise_template_id: e.id, rest_seconds: 90, notes: '', sets: e.s.map(s => ({ weight_kg: s[1], reps: s[2], duration_seconds: s[3] })) })) };
    await h.pide('/v1/routines/' + rut.id, 'PUT', revisa({ routine: n })); await this.d.put('rut', { ...rut, t: n.title, f: C.firmaR(a.antes.x), libre: 1 });
    await this.d.put('act', l.map(x => x === a ? { ...x, des: 1 } : x)); await this.apunta({ q: 'deshecho', n: n.title });
  }

  /* ---- avisar ---- */
  async envia(a) { const l = await this.d.get('subs') || []; let n = 0; const ok = []; for (const s of l) { let v = true; try { v = await manda(this.env, s, { t: a.tit, b: a.txt, k: a.tipo }); if (v) n++; } catch { /* otra vez será */ } if (v) ok.push(s); } if (ok.length !== l.length) await this.d.put('subs', ok); return n; }
  async avisa(S, a, hora, cuenta) {
    if (!a) return; const [de, hasta] = S.P.calla, calla = de !== hasta && (de > hasta ? hora >= de || hora < hasta : hora >= de && hora < hasta); await this.apunta({ q: 'aviso', k: a.tipo, n: a.tit, x: a.txt, tarde: calla ? 1 : undefined });
    if (a.k) S.dicho = { ...(S.dicho || {}), [a.k]: Date.now() }; if (cuenta) { const c = await this.d.get('cont') || {}; c.n = (c.n || 0) + 1; await this.d.put('cont', c); }
    if (calla) await this.d.put('luego', a); else await this.envia(a);
  }

  /* ---- una vuelta de trabajo ---- */
  async trabaja(motivo) {
    const S = await this.d.get('S'); if (!S) return; const tz = await this.d.get('tz'), C = cerebro(S), h = await this.hevy(), nuevos = await this.lee(h), ahora = Date.now(), hoy = ahora + desfase(tz, ahora), hora = new Date(hoy).getUTCHours(), dia = C.clave(hoy), c = await this.d.get('cont') || {};
    await this.d.put({ ult: ahora, caido: 0 }); const lun = C.clave(hoy - C.DOW(hoy) * DIA); if (c.lun !== lun) { c.lun = lun; c.n = 0; await this.d.put('cont', c); }
    const luego = await this.d.get('luego'), [de, hasta] = S.P.calla; if (luego && !(de > hasta ? hora >= de || hora < hasta : hora >= de && hora < hasta)) { await this.d.delete('luego'); await this.envia(luego); }
    const pend = await this.d.get('pend'), otroDia = c.dia !== dia, toca = hora >= S.P.hora && c.av !== dia, dom = C.DOW(hoy) === 6 && hora >= 19 && c.res !== dia;
    if (!(nuevos.length || nuevos.borrado || pend || otroDia || toca || dom || motivo !== 'ronda')) return;
    await this.d.delete('pend'); const D = await this.datos(h, C, tz); let Q = C.piensa(D, S, hoy);
    for (const q of Q.fin) await this.apunta({ q: 'veredicto', tt: q.tt, r: q.r, n: q.d?.n || '', v: q.v });
    // lo que le has escrito en la nota del entreno
    let pide = null; for (const w of nuevos) { const o = C.ordenes(nuevos.notas[w.id]); if (o && ahora - w.a < 3 * DIA) pide = { ...pide, ...o }; } if (pide) { C.obedece(Q, pide); await this.apunta({ q: 'orden', x: C.diceOrden(pide) }); Q = C.piensa(D, S, hoy); if (pide.sigue) await this.d.delete('espera'); }
    const rec = nuevos.filter(w => ahora - w.b < 1.5 * DIA).sort((a, b) => b.a - a.a)[0]; if (rec) await this.apunta({ q: 'entreno', n: rec.t, s: rec.x.reduce((a, e) => a + e.s.length, 0) });
    const esc = await this.escribe(h, C, Q, motivo === 'alta' ? 'alta' : rec ? 'entreno' : pend || motivo === 'mano' ? 'ajuste' : 'dia'); if (pide?.deshaz) try { await this.deshaz('ultimo'); } catch { /* no había nada */ }
    if (rec) await this.avisa(S, C.avisoEntreno(Q, { ...rec, a: rec.a + desfase(tz, rec.a) }, esc), hora);
    if (motivo !== 'alta') { const k = await this.d.get('cont') || {}; if (toca) { k.av = dia; await this.d.put('cont', k); if (!rec) { const a = C.avisoDia(Q, S.P.max - (k.n || 0)); await this.avisa(S, a, hora, a && a.tipo !== 'dia'); } } if (dom) { const j = await this.d.get('cont') || {}; j.res = dia; await this.d.put('cont', j); await this.avisa(S, C.avisoSemana(Q), hora); } }
    const k = await this.d.get('cont') || {}; k.dia = dia; if (motivo === 'alta' && hora >= S.P.hora) k.av = dia; await this.d.put({ cont: k, S });
    await this.programa(hora, D.w.length ? (hoy - Math.max(...D.w.map(w => w.a))) / DIA : 99);
  }
  programa(hora, parado = 0) { return this.d.setAlarm(Date.now() + (hora < 6 ? 45 : parado > 30 ? 60 : 10) * MIN); }
  async alarm() {
    await this.turno(async () => {
      const S = await this.d.get('S'); if (!S) return; const hora = new Date(Date.now() + desfase(await this.d.get('tz'), Date.now())).getUTCHours(); await this.programa(hora);
      try { await this.trabaja('ronda'); } catch (e) {
        if (e.error === 'sesion' || e.error === 'permiso') { const n = (await this.d.get('caido') || 0) + 1; await this.d.put('caido', n); if (n === 2) { const a = { tipo: 'caido', tit: 'Sotto', txt: cerebro(S).AVISO.caido()[S.tono] }; await this.apunta({ q: 'caido' }); await this.envia(a); } await this.d.setAlarm(Date.now() + Math.min(24, 2 ** n) * 36e5); }
        else if (!e.error) console.error('ronda', e.message);
      }
    });
  }
}
