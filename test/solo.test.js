import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { Llavero, Silencioso } from '../src/worker.js';
import { cifra, suscripcion } from '../src/avisos.js';
import { texto } from '../scripts/motor.mjs';
import { hevyFalso } from './hevy-falso.js';

const O = 'https://strata.example', DIA = 864e5, b64 = b => Buffer.from(b).toString('base64url');
class Almacen { // como el de Cloudflare: copia lo que guarda y limita el tamaño
  m = new Map(); alarma = null;
  async get(k) { const c = v => v === undefined ? undefined : structuredClone(v); return Array.isArray(k) ? new Map(k.filter(x => this.m.has(x)).map(x => [x, c(this.m.get(x))])) : c(this.m.get(k)); }
  async put(k, v) { const o = typeof k === 'string' ? { [k]: v } : k; assert.ok(Object.keys(o).length <= 128); for (const x in o) { assert.ok(JSON.stringify(o[x] ?? null).length < 2e6); this.m.set(x, structuredClone(o[x])); } }
  async delete(k) { return this.m.delete(k); } async deleteAll() { this.m.clear(); } async setAlarm(t) { this.alarma = t; } async deleteAlarm() { this.alarma = null; }
  async list({ prefix }) { return new Map([...this.m].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])); }
}
const espacio = (K, env) => { const o = new Map(); return { o, idFromName: n => n, get: n => { if (!o.has(n)) { const s = new Almacen(); o.set(n, Object.assign(new K({ storage: s }, env), { alm: s })); } const d = o.get(n); return { fetch: (u, i) => d.fetch(new Request(u, i)) }; } }; };
const PB = '79D0BB3A', serie = (kg, r) => ({ type: 'normal', weight_kg: kg, reps: r, duration_seconds: null }), ej = (id, kg, r, n = 3) => ({ title: id, exercise_template_id: id, sets: Array.from({ length: n }, () => serie(kg, r)) });
const entreno = (id, hace, x, rid = 'mia-00001', description = '') => ({ id, title: 'Empuje', description, routine_id: rid, start_time: new Date(Date.now() - hace * DIA - 50 * 6e4).toISOString(), end_time: new Date(Date.now() - hace * DIA).toISOString(), exercises: x });
function sitio(hx) {
  const h = hevyFalso({ limite: 9, ...hx }), push = [], env = { HEVY_CLIENT_ID: 'cli', HEVY_CLIENT_SECRET: 'sec', ASSETS: {} }, tarro = new Map(); env.LLAVERO = espacio(Llavero, env); env.SILENCIOSO = espacio(Silencioso, env);
  const ids = [PB, '1B2B1E7C', 'C7973E0E']; h.rutinas.push({ id: 'mia-00001', title: 'Empuje', created_at: '2026-10-01T10:00:00Z', exercises: ids.map(i => ej(i, i === '1B2B1E7C' ? null : 60, 8)) });
  h.w = Array.from({ length: 24 }, (_, i) => entreno('w' + i, 2 + i * 2.33, [ej(PB, 60, 8), ej('1B2B1E7C', null, 6), ej('C7973E0E', 100, 10)]));
  globalThis.fetch = async (u, o) => String(u).startsWith('https://fcm.googleapis.com/') ? (push.push([u, o]), new Response('', { status: push.muerta ? 410 : 201 })) : h.fetch(u, o);
  const va = async (ruta, { metodo = 'GET', cuerpo, t = tarro } = {}) => { const r = await worker.fetch(new Request(O + ruta, { method: metodo, headers: { cookie: [...t].map(q => q.join('=')).join('; '), ...(metodo === 'GET' ? {} : { 'x-strata': '1', origin: O }) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined }), env); for (const c of r.headers.getSetCookie()) { const [n, v] = c.split(';')[0].split(/=(.*)/s); if (/Max-Age=0/.test(c)) t.delete(n); else t.set(n, v); } return r; };
  const entra = async (t = tarro) => { const a = await va('/api/entrar', { t }), st = new URL(a.headers.get('location')).searchParams.get('state'); return va(`/api/vuelta?code=${h.codigo()}&state=${st}`, { t }); };
  const P = { min: [45, 45, 45, 45, 45, 45, 45], calla: [0, 0], hora: 5, avisos: {} }, activa = (S = {}) => va('/api/auto/activa', { metodo: 'POST', cuerpo: { tz: 'Europe/Madrid', S: { lang: 'es', lb: false, tono: 1, P, ...S } } });
  const solo = () => env.SILENCIOSO.o.get('u:prueba'), post = (r, c = {}) => va('/api/auto/' + r, { metodo: 'POST', cuerpo: c }), sotto = () => h.rutinas.find(r => /^Sotto/.test(r.title)), est = async () => (await va('/api/auto')).json();
  const suma = w => { h.w.unshift(w); h.eventos.unshift({ t: Date.now(), type: 'updated', workout: w }); };
  return { h, env, va, entra, activa, solo, post, sotto, est, suma, push, tarro, P };
}
async function movil() { const p = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), auth = crypto.getRandomValues(new Uint8Array(16)), pub = new Uint8Array(await crypto.subtle.exportKey('raw', p.publicKey)); return { p, pub, auth, sub: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: b64(pub), auth: b64(auth) } } }; }
async function descifra(m, c) { // el otro lado, escrito aparte según la RFC 8291
  const T = t => new TextEncoder().encode(t), u = (...a) => new Uint8Array(Buffer.concat(a.map(x => Buffer.from(x)))), h = async (s, k, i, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info: i }, await crypto.subtle.importKey('raw', k, 'HKDF', false, ['deriveBits']), n * 8));
  const sal = c.slice(0, 16), serv = c.slice(21, 86), z = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', serv, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, m.p.privateKey, 256)), ikm = await h(m.auth, z, u(T('WebPush: info\0'), m.pub, serv), 32);
  const d = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: await h(sal, ikm, T('Content-Encoding: nonce\0'), 12) }, await crypto.subtle.importKey('raw', await h(sal, ikm, T('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt']), c.slice(86))); assert.equal(d.at(-1), 2); return new TextDecoder().decode(d.slice(0, -1));
}

test('el motor del servidor es el mismo que el de la página', () => assert.equal(readFileSync(new URL('../src/motor.gen.js', import.meta.url), 'utf8'), texto(), 'falta npm run motor'));
test('activar: lee, crea su rutina, no toca las demás y no enseña el acceso', async () => {
  const s = sitio(); await s.entra(); const antes = JSON.stringify(s.h.rutinas); const r = await s.activa(); assert.equal(r.status, 200); const j = await r.json(); assert.equal(j.activo, true);
  assert.ok(s.sotto()); assert.equal(JSON.stringify(s.h.rutinas.slice(0, 2)), antes); assert.ok(s.solo().alm.alarma > Date.now());
  const todo = JSON.stringify([...s.solo().alm.m]) + JSON.stringify(j) + [...s.tarro]; assert.doesNotMatch(todo, /\b(acc|ref)\d+\b/); assert.equal((await (await s.va('/api/estado')).json()).auto, true); assert.equal((await s.va('/api/rutinas?pagina=1')).status, 200);
});
test('al terminar un entreno reescribe la rutina y avisa una sola vez', async () => {
  const s = sitio(); await s.entra(); await s.activa(); const m = await movil(); assert.equal((await s.post('suscribe', { sub: m.sub })).status, 200);
  const v = JSON.stringify(s.sotto().exercises); await s.solo().alarm(); assert.equal(s.push.length, 0);
  s.suma(entreno('n1', 0.01, [ej(PB, 70, 8), ej('1B2B1E7C', null, 8), ej('C7973E0E', 110, 10)], s.sotto().id)); await s.solo().alarm(); await s.solo().alarm();
  assert.equal(s.push.length, 1); const d = JSON.parse(await descifra(m, new Uint8Array(s.push[0][1].body))); assert.match(d.b, /Récord.*Hevy/); assert.match(s.push[0][1].headers.authorization, /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=/);
  assert.notEqual(JSON.stringify(s.sotto().exercises), v); const e = await s.est(); assert.ok(e.act.some(a => a.q === 'entreno')); assert.ok(e.act.some(a => a.q === 'rutina' && a.m === 'entreno' && a.cam.length));
});
test('sin nada nuevo solo hace una pregunta a Hevy', async () => { const s = sitio(); await s.entra(); await s.activa(); await s.solo().alarm(); s.h.llamadas.length = 0; await s.solo().alarm(); assert.deepEqual(s.h.llamadas, [['GET', '/v1/workouts/events']]); });
test('respeta lo que cambias a mano, el cambio de nombre y el borrado', async () => {
  const s = sitio(); await s.entra(); await s.activa(); s.sotto().exercises[0].sets[0].reps = 20; const v = JSON.stringify(s.sotto()); await s.post('ajustes', { S: { P: { ...s.P, min: Array(7).fill(20) } } }); await s.solo().alarm(); assert.equal(JSON.stringify(s.sotto()), v); assert.ok((await s.est()).act.some(a => a.q === 'mano'));
  await s.post('ajustes', { S: {}, reactiva: 1 }); const d = s.solo().alm; d.m.get('rut').f = null; await s.solo().alarm(); assert.notEqual(JSON.stringify(s.sotto()), v);
  const r = s.sotto(); r.title = 'Mi rutina'; const w = JSON.stringify(r); s.suma(entreno('n2', .01, [ej(PB, 60, 9)])); await s.solo().alarm(); assert.equal(JSON.stringify(r), w); assert.equal((await s.est()).pausa, 'nombre'); assert.ok(!s.sotto());
  s.h.rutinas = s.h.rutinas.filter(x => x !== r); s.suma(entreno('n3', .01, [ej(PB, 60, 9)])); await s.solo().alarm(); assert.ok(!s.sotto());
});
test('deshacer devuelve la rutina anterior y no la vuelve a pisar', async () => {
  const s = sitio(); await s.entra(); await s.activa(); const v = s.sotto().exercises.map(e => e.sets.map(x => [x.weight_kg, x.reps])); await s.post('ajustes', { S: { P: { ...s.P, min: Array(7).fill(15) } } }); await s.solo().alarm(); assert.notDeepEqual(s.sotto().exercises.map(e => e.sets.map(x => [x.weight_kg, x.reps])), v);
  const a = (await s.est()).act.find(x => x.puede); assert.equal((await s.post('deshaz', { id: a.id })).status, 200); assert.deepEqual(s.sotto().exercises.map(e => e.sets.map(x => [x.weight_kg, x.reps])), v); await s.solo().alarm(); assert.deepEqual(s.sotto().exercises.map(e => e.sets.map(x => [x.weight_kg, x.reps])), v);
});
test('obedece lo que escribes en la nota del entreno', async () => { const s = sitio(); await s.entra(); await s.activa(); s.suma(entreno('n4', .01, [ej(PB, 60, 8)], null, 'Bien. Sotto 20 min, suave')); await s.solo().alarm(); const e = await s.est(); assert.ok(e.act.some(a => a.q === 'orden')); const q = Object.values(e.S.P.dia)[0]; assert.equal(q.m, 20); assert.equal(q.su, 1); const t = +/(\d+) min/.exec(s.sotto().title)[1]; assert.ok(t <= 22, t); });
test('de noche guarda el aviso y lo manda después', async () => { const s = sitio(); await s.entra(); const h = new Date().getHours(); await s.activa({ P: { ...s.P, calla: [0, 23] } }); const m = await movil(); await s.post('suscribe', { sub: m.sub }); if (+new Intl.DateTimeFormat('en', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Madrid' }).format() === 23) return; s.suma(entreno('n5', .01, [ej(PB, 75, 8)])); await s.solo().alarm(); assert.equal(s.push.length, 0); await s.post('ajustes', { S: { P: s.P } }); await s.solo().alarm(); assert.equal(s.push.length, 1); });
test('pausado no escribe; desactivar borra todo y la sesión sigue', async () => {
  const s = sitio(); await s.entra(); await s.activa({ P: { ...s.P, escribe: 0 } }); assert.ok(!s.sotto()); const r = await s.post('para'); assert.equal(r.status, 200); assert.equal(s.solo().alm.m.size, 0); assert.equal(s.solo().alm.alarma, null); assert.equal((await s.va('/api/entrenos?pagina=1')).status, 200); assert.equal((await s.est()).activo, false);
  await s.activa(); await s.va('/api/salir', { metodo: 'POST' }); assert.equal(s.solo().alm.m.size, 0); assert.equal((await s.va('/api/auto')).status, 401);
});
test('otro móvil de la misma cuenta se suma; sin la llave nadie entra', async () => {
  const s = sitio(); await s.entra(); await s.activa(); const t = new Map(); await s.entra(t); const e = await (await s.va('/api/auto', { t })).json(); assert.equal(e.activo, true); assert.equal((await s.est()).activo, true); assert.equal((await s.va('/api/rutinas?pagina=1')).status, 200);
  for (const r of ['estado', 'acceso', 'borra', 'ajustes']) assert.equal((await s.solo().fetch(new Request('https://solo/' + r, { method: 'POST', body: '{"k":"mala"}' }))).status, 401, r);
});
test('si Hevy corta el acceso avisa una vez y espacia los intentos', async () => { const s = sitio(); await s.entra(); await s.activa(); const m = await movil(); await s.post('suscribe', { sub: m.sub }); s.h.accesos.clear(); s.h.refrescos.clear(); for (let i = 0; i < 4; i++) await s.solo().alarm(); assert.equal(s.push.length, 1); assert.ok(s.solo().alm.alarma - Date.now() > 7 * 36e5); assert.equal((await s.est()).caido, 4); });
test('el límite del plan gratis se explica y no se insiste en el registro', async () => { const s = sitio({ limite: 2 }); await s.entra(); await s.activa(); await s.post('ahora'); const e = await s.est(); assert.equal(e.pausa, 'limite'); assert.equal(e.act.filter(a => a.q === 'limite').length, 1); });
test('solo acepta direcciones de avisos de navegadores y limpia las muertas', async () => {
  const s = sitio(); await s.entra(); await s.activa(); const m = await movil(); for (const endpoint of ['https://evil.example/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.io/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com:8443/x']) assert.equal(suscripcion({ ...m.sub, endpoint }), null, endpoint);
  assert.equal((await s.post('suscribe', { sub: { ...m.sub, endpoint: 'https://evil.example' } })).status, 400); await s.post('suscribe', { sub: m.sub }); s.push.muerta = 1; await s.post('prueba'); assert.equal((await s.est()).subs, 0); assert.equal(await descifra(m, await cifra(m.sub, 'ñandú')), 'ñandú');
});
test('ajustes raros no rompen nada', async () => { const s = sitio(); await s.entra(); await s.activa(); const r = await s.post('ajustes', { S: { tono: 9, lang: 'xx', pruebas: 'x', P: { min: [1e9, -3, 'a'], dia: { '../': { m: 3 } }, rut: ['<b>'], pain: { __proto__: 4 } } } }); assert.equal(r.status, 200); await s.solo().alarm(); const e = await s.est(); assert.equal(e.S.tono, 1); assert.deepEqual(e.S.P.dia, {}); assert.deepEqual(e.S.P.min.slice(0, 2), [45, 0]); });
