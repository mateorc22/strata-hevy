/* Servidor de Strata (Cloudflare Workers). No guarda datos de nadie: el acceso a Hevy viaja cifrado en una cookie
   que la página no puede leer. Solo escribe rutinas que se llaman «Strata». */
const TOKEN = 'https://hevy.com/api/token', PERMISO = 'https://hevy.com/oauth/authorize', API = 'https://api.hevyapp.com';
const SESION = '__Host-strata', ESTADO = '__Host-estado', DIAS = 60, TITULO = /^(Strata|Sotto)( · [^\n]{1,60})?$/, marca = t => (TITULO.exec(t || '') || [])[1];

const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });
const fallo = (error, status) => Object.assign(Error(error), { error, status });
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const de64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const galleta = (r, n) => { for (const p of (r.headers.get('cookie') || '').split(/;\s*/)) if (p.startsWith(n + '=')) return p.slice(n.length + 1); return null; };
const pon = (n, v, seg) => `${n}=${v}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${seg}`;

/* La clave que cifra las cookies: la que se ponga en SESSION_KEY o, si no hay, una al azar que se crea en el primer
   uso y se queda en el almacén privado del propio servidor. Es lo único que se guarda ahí. */
export class Llavero {
  constructor(estado) { this.estado = estado; }
  async fetch() {
    let k = await this.estado.storage.get('clave');
    if (!k) { k = b64(crypto.getRandomValues(new Uint8Array(32))); await this.estado.storage.put('clave', k); }
    return new Response(k);
  }
}
let secreta;
async function llave(env) {
  let k = env.SESSION_KEY;
  if (!k && env.LLAVERO) k = secreta ||= await (await env.LLAVERO.get(env.LLAVERO.idFromName('cookies')).fetch('https://llavero/')).text();
  if (!k || k.length < 24) throw fallo('configuracion', 500);
  return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function cierra(env, o) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await llave(env), new TextEncoder().encode(JSON.stringify(o)));
  return b64(iv) + '.' + b64(c);
}
async function abre(env, t) {
  if (!t) return null;
  const k = await llave(env);
  try { const [iv, c] = t.split('.'); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: de64(iv) }, k, de64(c)))); } catch { return null; }
}

/* ---- acceso con Hevy (OAuth) ---- */
const conOAuth = env => !!(env.HEVY_CLIENT_ID && env.HEVY_CLIENT_SECRET);
// la clave personal solo sirve para probar la app antes de tener OAuth
const conClave = env => env.PERMITIR_CLAVE === '1' && !conOAuth(env);
const vuelta = (env, url) => (env.URL_PUBLICA || url.origin).replace(/\/$/, '') + '/api/vuelta';
async function pideToken(env, campos) {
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

/* ---- llamadas a Hevy: renueva el acceso si hace falta y avisa si la sesión ha cambiado ---- */
function cliente(env, s) {
  const c = { s, cambia: false, margen: 60000 };
  const renueva = async () => { const u = c.s.u; c.s = await pideToken(env, { grant_type: 'refresh_token', refresh_token: c.s.r }); c.s.u ||= u; c.cambia = true; };
  c.pide = async (ruta, metodo = 'GET', cuerpo) => {
    if (c.s.m === 'oauth' && c.s.e - Date.now() < c.margen) await renueva();
    for (let n = 0; ; n++) {
      const r = await fetch((env.HEVY_API || API) + ruta, { method: metodo, headers: { accept: 'application/json', ...(c.s.m === 'oauth' ? { authorization: 'Bearer ' + c.s.a } : { 'api-key': c.s.k }), ...(cuerpo ? { 'content-type': 'application/json' } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
      if (r.ok) { const t = await r.text(); try { return t ? JSON.parse(t) : {}; } catch { return {}; } }
      const t = (await r.text()).slice(0, 500);
      if (r.status === 401 && c.s.m === 'oauth' && !n) { await renueva(); continue; }
      if (r.status === 401) throw fallo('sesion', 401);
      if (r.status === 403) throw fallo(metodo === 'POST' && /limit/i.test(t) ? 'limite' : c.s.m === 'clave' ? 'sesion' : 'permiso', 403);
      if (r.status === 404 && metodo === 'GET' && /page/i.test(t + ruta)) return { page_count: 0 };
      if (r.status === 429) throw fallo('espera', 429);
      console.error('Hevy', metodo, ruta.split('?')[0], r.status);
      throw fallo('hevy', 502);
    }
  };
  return c;
}

/* ---- solo deja pasar una rutina Strata bien formada ---- */
const num = (v, max) => v == null ? null : Number.isFinite(v) && v >= 0 && v <= max ? v : NaN, ent = (v, max) => v == null ? null : Number.isInteger(v) && v >= 0 && v <= max ? v : NaN;
function revisa(b, nueva) {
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

/* La vuelta ha caído en un navegador que no empezó la conexión: se pasa a la app, que comprueba el estado con su propia cookie.
   El código no sirve sin ese estado ni sin el secreto del servidor. */
function aLaApp(url) {
  const q = new URLSearchParams(); for (const k of ['code', 'state', 'error']) if (/^[\w.~-]{1,2000}$/.test(url.searchParams.get(k) || '')) q.set(k, url.searchParams.get(k));
  const a = `intent://${url.host}/api/vuelta?${q}#Intent;scheme=https;package=app.strata.hevy;end`.replace(/&/g, '&amp;');
  return new Response(`<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=${a}"><title>Strata</title><style>body{font:17px/1.5 system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-content:center;gap:20px;text-align:center;padding:24px;box-sizing:border-box;background:#0d1822;color:#f5f4f0}a{background:#f5f4f0;color:#0d1822;border-radius:28px;padding:16px 26px;font-weight:600;text-decoration:none}</style><p>Hevy ha respondido.<br>Hevy has answered.</p><a href="${a}">Volver a Strata / Back to Strata</a></html>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" } });
}

async function api(req, env, url) {
  const ruta = url.pathname.slice(5), m = req.method, pagina = Math.min(500, Math.max(1, parseInt(url.searchParams.get('pagina')) || 1));
  const dentro = await abre(env, galleta(req, SESION));
  if (m === 'GET' && ruta === 'estado') return json({ dentro: !!dentro, usuario: dentro?.u || null, oauth: conOAuth(env), clave: conClave(env) });
  if (m === 'GET' && ruta === 'entrar') {
    if (!conOAuth(env)) return Response.redirect(url.origin + '/?error=estado', 302);
    // la app de Android marca su entrada: así, si Hevy vuelve por el navegador, sabemos devolverla a la app
    const st = (url.searchParams.get('app') ? 'app.' : url.searchParams.get('de') === 'sotto' ? 'sotto.' : '') + b64(crypto.getRandomValues(new Uint8Array(24)));
    return new Response(null, { status: 302, headers: { location: (env.HEVY_PERMISO || PERMISO) + '?' + new URLSearchParams({ client_id: env.HEVY_CLIENT_ID, redirect_uri: vuelta(env, url), state: st }), 'set-cookie': pon(ESTADO, st, 600), 'cache-control': 'no-store' } });
  }
  if (m === 'GET' && ruta === 'vuelta') {
    const ir = (q, s) => { const h = new Headers({ location: (/^sotto\./.test(url.searchParams.get('state') || '') ? '/sotto/?' : '/?') + q, 'cache-control': 'no-store' }); h.append('set-cookie', pon(ESTADO, '', 0)); if (s) h.append('set-cookie', s); return new Response(null, { status: 302, headers: h }); };
    const st = galleta(req, ESTADO), code = url.searchParams.get('code');
    if (!st && /^app\.[\w-]{20,}$/.test(url.searchParams.get('state') || '')) return aLaApp(url);
    if (url.searchParams.get('error')) return ir('error=cancelado');
    if (!st || !code || st !== url.searchParams.get('state')) return ir('error=estado');
    try { return ir('conectado', pon(SESION, await cierra(env, await pideToken(env, { grant_type: 'authorization_code', code })), DIAS * 86400)); } catch (e) { console.error('Hevy no da el acceso', e.status, e.motivo || e.message); return ir('error=' + (e.error === 'espera' ? 'espera' : 'acceso')); }
  }
  // lo que cambia algo solo se acepta desde nuestra propia página
  if (m !== 'GET' && (req.headers.get('x-strata') !== '1' || (req.headers.get('origin') && req.headers.get('origin') !== url.origin))) return json({ error: 'origen' }, 403);
  if (m === 'POST' && ruta === 'salir') return json({ ok: true }, 200, { 'set-cookie': pon(SESION, '', 0) });
  if (m === 'POST' && ruta === 'clave') {
    if (!conClave(env)) return json({ error: 'sinclave' }, 403);
    const k = String((await req.json().catch(() => ({}))).clave || '');
    if (!/^[\w-]{16,100}$/.test(k)) return json({ error: 'clave' }, 400);
    const s = { m: 'clave', k };
    try { await cliente(env, s).pide('/v1/workouts?page=1&pageSize=1'); } catch (e) { return json({ error: e.error === 'sesion' ? 'clave' : e.error || 'hevy' }, e.status || 502); }
    return json({ ok: true }, 200, { 'set-cookie': pon(SESION, await cierra(env, s), DIAS * 86400) });
  }
  if (!dentro) return json({ error: 'sesion' }, 401);
  const h = cliente(env, dentro);
  // la primera página renueva con tiempo de sobra: las siguientes llegan a la vez y el permiso de renovación es de un solo uso
  if (pagina === 1) h.margen = 300000;
  // si el acceso se ha renovado hay que devolverlo siempre, aunque lo demás falle: el anterior ya no sirve
  const sale = async (o, st) => json(o, st, h.cambia ? { 'set-cookie': pon(SESION, await cierra(env, h.s), DIAS * 86400) } : {});
  try {
    if (m === 'GET' && ruta === 'entrenos') return await sale(await h.pide(`/v1/workouts?page=${pagina}&pageSize=10`));
    if (m === 'GET' && ruta === 'cambios') {
      const d = new Date(url.searchParams.get('desde') || NaN); if (Number.isNaN(+d)) throw fallo('datos', 400);
      return await sale(await h.pide(`/v1/workouts/events?page=${pagina}&pageSize=10&since=${encodeURIComponent(d.toISOString())}`));
    }
    if (m === 'GET' && ruta === 'rutinas') return await sale(await h.pide(`/v1/routines?page=${pagina}&pageSize=10`));
    if (m === 'GET' && ruta === 'fichas') return await sale(await h.pide(`/v1/exercise_templates?page=${pagina}&pageSize=100`));
    if (m === 'POST' && ruta === 'rutina') { await h.pide('/v1/routines', 'POST', revisa(await req.json().catch(() => null), true)); return await sale({ ok: true }); }
    const id = m === 'PUT' && /^rutina\/([\w-]{8,64})$/.exec(ruta);
    if (id) {
      const b = revisa(await req.json().catch(() => null)), q = await h.pide('/v1/routines/' + id[1]), r = Array.isArray(q.routine) ? q.routine[0] : q.routine || q;
      if (!marca(r.title) || marca(r.title) !== marca(b.routine.title)) throw fallo('nostrata', 409);
      await h.pide('/v1/routines/' + id[1], 'PUT', b); return await sale({ ok: true });
    }
    return await sale({ error: 'ruta' }, 404);
  } catch (e) {
    if (!e.error) console.error(e);
    if (e.error === 'sesion') return json({ error: 'sesion' }, 401, { 'set-cookie': pon(SESION, '', 0) });
    return sale({ error: e.error || 'hevy' }, e.status || 500);
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return await api(req, env, url); } catch (e) { if (!e.error) console.error(e); return json({ error: e.error || 'hevy' }, e.status || 500); }
  }
};
