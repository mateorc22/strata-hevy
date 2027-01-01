/* Servidor de Strata (Cloudflare Workers). El acceso a Hevy viaja cifrado en una cookie que la página no puede leer.
   Solo se guarda algo en el servidor si alguien activa el modo automático de Sotto (src/silencioso.js). Solo escribe rutinas que se llaman «Strata». */
import { Llavero, json, fallo, b64, cierra, abre, pideToken, cliente, revisa, marca, firmante } from './comun.js';
import { publica } from './avisos.js';
import { Silencioso } from './silencioso.js';
export { Llavero, Silencioso };
const PERMISO = 'https://hevy.com/oauth/authorize', SESION = '__Host-strata', ESTADO = '__Host-estado', DIAS = 60;
const galleta = (r, n) => { for (const p of (r.headers.get('cookie') || '').split(/;\s*/)) if (p.startsWith(n + '=')) return p.slice(n.length + 1); return null; };
const pon = (n, v, seg) => `${n}=${v}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${seg}`;
/* el asistente de una persona; con la cuenta de Hevy como nombre, otro móvil suyo se engancha al mismo */
async function solo(env, id, ruta, cuerpo = {}) { const r = await env.SILENCIOSO.get(env.SILENCIOSO.idFromName(id)).fetch('https://solo/' + ruta, { method: 'POST', body: JSON.stringify(cuerpo) }), j = await r.json(); if (!r.ok) throw fallo(j.error || 'hevy', r.status); return j; }

/* ---- acceso con Hevy (OAuth) ---- */
const conOAuth = env => !!(env.HEVY_CLIENT_ID && env.HEVY_CLIENT_SECRET);
// la clave personal solo sirve para probar la app antes de tener OAuth
const conClave = env => env.PERMITIR_CLAVE === '1' && !conOAuth(env);
const vuelta = (env, url) => (env.URL_PUBLICA || url.origin).replace(/\/$/, '') + '/api/vuelta';
/* La vuelta ha caído en un navegador que no empezó la conexión: se pasa a la app, que comprueba el estado con su propia cookie.
   El código no sirve sin ese estado ni sin el secreto del servidor. */
function aLaApp(url) {
  const q = new URLSearchParams(); for (const k of ['code', 'state', 'error']) if (/^[\w.~-]{1,2000}$/.test(url.searchParams.get(k) || '')) q.set(k, url.searchParams.get(k));
  const a = `intent://${url.host}/api/vuelta?${q}#Intent;scheme=https;package=app.strata.hevy;end`.replace(/&/g, '&amp;');
  return new Response(`<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=${a}"><title>Strata</title><style>body{font:17px/1.5 system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-content:center;gap:20px;text-align:center;padding:24px;box-sizing:border-box;background:#0d1822;color:#f5f4f0}a{background:#f5f4f0;color:#0d1822;border-radius:28px;padding:16px 26px;font-weight:600;text-decoration:none}</style><p>Hevy ha respondido.<br>Hevy has answered.</p><a href="${a}">Volver a Strata / Back to Strata</a></html>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" } });
}

/* ---- modo automático: se activa a propósito y al quitarlo se borra todo ---- */
async function auto(req, env, s, m, que) {
  const cookie = async o => ({ 'set-cookie': pon(SESION, await cierra(env, o), DIAS * 86400) });
  try {
    if (!env.SILENCIOSO) return json({ activo: false, puede: false });
    if (m === 'GET' && !que) { const clave = publica(await firmante(env)); return json(s.m === 'auto' ? { ...await solo(env, s.id, 'estado', { k: s.k }), clave } : { activo: false, puede: s.m === 'oauth', clave }); }
    if (m !== 'POST') return json({ error: 'ruta' }, 404);
    const t = await req.text(); if (t.length > 150000) return json({ error: 'datos' }, 413); let b = {}; try { b = JSON.parse(t || '{}') || {}; } catch { /* vacío */ }
    if (que === 'activa') {
      if (s.m === 'auto') return json(await solo(env, s.id, 'estado', { k: s.k })); if (s.m !== 'oauth') return json({ error: 'permiso' }, 403);
      const id = s.u ? 'u:' + s.u : 'x:' + b64(crypto.getRandomValues(new Uint8Array(18))), r = await solo(env, id, 'crea', { t: s, S: b.S, tz: b.tz });
      if (r.error) return json({ error: r.error }, 502, r.t ? await cookie(r.t) : {}); return json(r.estado, 200, await cookie({ m: 'auto', id, k: r.k, u: s.u }));
    }
    if (s.m !== 'auto') return json({ error: 'sinauto' }, 409);
    if (que === 'para') { const r = await solo(env, s.id, 'borra', { k: s.k, devuelve: 1 }); return json({ activo: false, puede: true }, 200, r.t ? await cookie(r.t) : { 'set-cookie': pon(SESION, '', 0) }); }
    if (['ajustes', 'ahora', 'deshaz', 'suscribe', 'calla', 'prueba'].includes(que)) return json(await solo(env, s.id, que, { S: b.S, tz: b.tz, id: b.id, sub: b.sub, endpoint: b.endpoint, reactiva: b.reactiva, k: s.k }));
    return json({ error: 'ruta' }, 404);
  } catch (e) { if (!e.error) console.error(e.message); return json({ error: e.error || 'hevy' }, e.status || 500, e.error === 'sesion' ? { 'set-cookie': pon(SESION, '', 0) } : {}); }
}

async function api(req, env, url) {
  const ruta = url.pathname.slice(5), m = req.method, pagina = Math.min(500, Math.max(1, parseInt(url.searchParams.get('pagina')) || 1));
  const dentro = await abre(env, galleta(req, SESION));
  if (m === 'GET' && ruta === 'estado') return json({ dentro: !!dentro, usuario: dentro?.u || null, oauth: conOAuth(env), clave: conClave(env), auto: dentro?.m === 'auto' });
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
    try {
      let t = await pideToken(env, { grant_type: 'authorization_code', code });
      // si esta cuenta ya tenía el modo automático, este móvil se suma a él
      if (t.u && env.SILENCIOSO) { const id = 'u:' + t.u, q = await solo(env, id, 'reengancha', { t }); if (q.k) t = { m: 'auto', id, k: q.k, u: t.u }; }
      return ir('conectado', pon(SESION, await cierra(env, t), DIAS * 86400)); } catch (e) { console.error('Hevy no da el acceso', e.status, e.motivo || e.message); return ir('error=' + (e.error === 'espera' ? 'espera' : 'acceso')); }
  }
  // lo que cambia algo solo se acepta desde nuestra propia página
  if (m !== 'GET' && (req.headers.get('x-strata') !== '1' || (req.headers.get('origin') && req.headers.get('origin') !== url.origin))) return json({ error: 'origen' }, 403);
  if (m === 'POST' && ruta === 'salir' && dentro?.m === 'auto') try { await solo(env, dentro.id, 'borra', { k: dentro.k }); } catch (e) { if (e.error !== 'sesion') throw e; }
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
  if (ruta === 'auto' || ruta.startsWith('auto/')) return auto(req, env, dentro, m, ruta.slice(5));
  const h = dentro.m === 'auto' ? cliente(env, { m: 'oauth', a: '', e: 0, u: dentro.u }, s => solo(env, dentro.id, 'acceso', { k: dentro.k, viejo: s.a })) : cliente(env, dentro);
  // la primera página renueva con tiempo de sobra: las siguientes llegan a la vez y el permiso de renovación es de un solo uso
  if (pagina === 1 && dentro.m !== 'auto') h.margen = 300000;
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
