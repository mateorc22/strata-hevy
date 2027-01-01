/* Lo que comparten la entrada (worker.js) y el asistente (silencioso.js): cifrado, acceso a Hevy y filtro de rutinas. */
const TOKEN = 'https://hevy.com/api/token', API = 'https://api.hevyapp.com';
const TITULO = /^(Strata|Sotto)( · [^\n]{1,60})?$/;
export const marca = t => (TITULO.exec(t || '') || [])[1];
export const fallo = (error, status) => Object.assign(Error(error), { error, status });
export const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });
export const b64 = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const de64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const alea = n => b64(crypto.getRandomValues(new Uint8Array(n)));
export const huella = async t => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));

/* Claves al azar que se crean en el primer uso y no salen del servidor: la que cifra y la que firma los avisos. */
export class Llavero {
  constructor(estado) { this.estado = estado; }
  async fetch(req) {
    const vap = !!req && new URL(req.url || req).pathname === '/avisos', n = vap ? 'avisos' : 'clave';
    let k = await this.estado.storage.get(n);
    if (!k) { k = vap ? JSON.stringify(await crypto.subtle.exportKey('jwk', (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])).privateKey)) : alea(32); await this.estado.storage.put(n, k); }
    return new Response(k);
  }
}
let secreta, firma;
const pideLlave = async (env, n) => (await env.LLAVERO.get(env.LLAVERO.idFromName('cookies')).fetch('https://llavero/' + n)).text();
async function llave(env) {
  let k = env.SESSION_KEY;
  if (!k && env.LLAVERO) k = secreta ||= await pideLlave(env, '');
  if (!k || k.length < 24) throw fallo('configuracion', 500);
  return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export const firmante = async env => firma ||= JSON.parse(await pideLlave(env, 'avisos'));
export async function cierra(env, o) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await llave(env), new TextEncoder().encode(JSON.stringify(o)));
  return b64(iv) + '.' + b64(c);
}
export async function abre(env, t) {
  if (!t) return null;
  const k = await llave(env);
  try { const [iv, c] = t.split('.'); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: de64(iv) }, k, de64(c)))); } catch { return null; }
}

export async function pideToken(env, campos) {
  const r = await fetch(env.HEVY_TOKEN || TOKEN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: new URLSearchParams({ ...campos, client_id: env.HEVY_CLIENT_ID, client_secret: env.HEVY_CLIENT_SECRET }) });
  if (!r.ok) {
    // solo el código de error, nunca lo enviado ni lo recibido
    let motivo = ''; try { motivo = String((await r.json()).error).slice(0, 40); } catch { /* sin detalle */ }
    throw Object.assign(fallo(r.status === 429 ? 'espera' : r.status >= 500 ? 'hevy' : 'sesion', r.status === 429 ? 429 : r.status >= 500 ? 502 : 401), { motivo: r.status + ' ' + motivo });
  }
  const j = await r.json();
  if (!j.access_token) throw fallo('hevy', 502);
  return { m: 'oauth', a: j.access_token, r: j.refresh_token, e: Date.now() + (j.expires_in || 3600) * 1000, u: j.username || null };
}

/* ---- llamadas a Hevy: renueva el acceso si hace falta. «renovar» lo pone quien guarda el acceso ---- */
export function cliente(env, s, renovar) {
  const c = { s, cambia: false, margen: 60000 };
  const renueva = async () => { const u = c.s.u; if (renovar) c.s = { ...c.s, ...await renovar(c.s) }; else { c.s = await pideToken(env, { grant_type: 'refresh_token', refresh_token: c.s.r }); c.cambia = true; } c.s.u ||= u; };
  c.pide = async (ruta, metodo = 'GET', cuerpo) => {
    if (c.s.m === 'oauth' && c.s.e - Date.now() < c.margen) await renueva();
    for (let n = 0; ; n++) {
      const r = await fetch((env.HEVY_API || API) + ruta, { method: metodo, headers: { accept: 'application/json', ...(c.s.m === 'oauth' ? { authorization: 'Bearer ' + c.s.a } : { 'api-key': c.s.k }), ...(cuerpo ? { 'content-type': 'application/json' } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
      if (r.ok) { const t = await r.text(); try { return t ? JSON.parse(t) : {}; } catch { return {}; } }
      const t = (await r.text()).slice(0, 500);
      if (r.status === 401 && c.s.m === 'oauth' && !n) { await renueva(); continue; }
      if (r.status === 401) throw fallo('sesion', 401);
      if (r.status === 403) throw fallo(metodo === 'POST' && /limit/i.test(t) ? 'limite' : c.s.m === 'clave' ? 'sesion' : 'permiso', 403);
      if (r.status === 404 && metodo === 'GET' && /[?&]page=/.test(ruta)) return { page_count: 0 };
      if (r.status === 404) throw fallo('nohay', 404);
      if (r.status === 429) throw fallo('espera', 429);
      console.error('Hevy', metodo, ruta.split('?')[0], r.status);
      throw fallo('hevy', 502);
    }
  };
  return c;
}

/* ---- solo deja pasar una rutina propia bien formada ---- */
const num = (v, max) => v == null ? null : Number.isFinite(v) && v >= 0 && v <= max ? v : NaN, ent = (v, max) => v == null ? null : Number.isInteger(v) && v >= 0 && v <= max ? v : NaN;
export function revisa(b, nueva) {
  const r = b && b.routine, mal = () => { throw fallo('datos', 400); };
  if (!r || typeof r.title !== 'string' || !marca(r.title) || !Array.isArray(r.exercises) || !r.exercises.length || r.exercises.length > 40) mal();
  const o = { title: r.title, notes: String(r.notes || '').slice(0, 1000), exercises: r.exercises.map(e => {
    if (!/^[\w-]{4,64}$/.test(e.exercise_template_id || '') || !Array.isArray(e.sets) || !e.sets.length || e.sets.length > 12) mal();
    return { exercise_template_id: e.exercise_template_id, superset_id: null, rest_seconds: ent(e.rest_seconds, 900), notes: String(e.notes || '').slice(0, 500), sets: e.sets.map(s => {
      const q = { type: 'normal', weight_kg: num(s.weight_kg, 1000), reps: ent(s.reps, 500), duration_seconds: ent(s.duration_seconds, 7200), distance_meters: null };
      if (Object.values(q).some(Number.isNaN)) mal(); return q; }) };
  }) };
  if (nueva) o.folder_id = null;
  return { routine: o };
}
