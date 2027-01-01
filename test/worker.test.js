import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { Llavero } from '../src/worker.js';
import { hevyFalso } from './hevy-falso.js';

const O = 'https://strata.example';
function sitio(extra = {}, hx) {
  const h = hevyFalso(hx), env = { SESSION_KEY: 'x'.repeat(32), HEVY_CLIENT_ID: 'cli', HEVY_CLIENT_SECRET: 'sec', PERMITIR_CLAVE: '1', ASSETS: { fetch: async () => new Response('pagina') }, ...extra }, tarro = new Map();
  globalThis.fetch = h.fetch;
  const va = async (ruta, { metodo = 'GET', cuerpo, cab = {} } = {}) => {
    const r = await worker.fetch(new Request(O + ruta, { method: metodo, headers: { cookie: [...tarro].map(q => q.join('=')).join('; '), ...(metodo === 'GET' ? {} : { 'x-strata': '1', origin: O }), ...cab }, body: cuerpo ? JSON.stringify(cuerpo) : undefined }), env);
    for (const c of r.headers.getSetCookie()) { const [n, v] = c.split(';')[0].split(/=(.*)/s); assert.match(c, /Secure; HttpOnly; SameSite=Lax/); if (/Max-Age=0/.test(c)) tarro.delete(n); else tarro.set(n, v); }
    return r;
  };
  const entra = async () => { const a = await va('/api/entrar'), st = new URL(a.headers.get('location')).searchParams.get('state'); return va(`/api/vuelta?code=${h.codigo()}&state=${st}`); };
  return { h, env, tarro, va, entra };
}
const rutina = (o = {}) => ({ routine: { title: 'Strata', notes: 'n', exercises: [{ exercise_template_id: '3D0C7C75', rest_seconds: 90, notes: '', sets: [{ type: 'normal', weight_kg: 15, reps: 10, duration_seconds: null }] }], ...o } });

test('entra con Hevy, lee y cierra', async () => {
  const s = sitio(); const a = await s.va('/api/entrar'), u = new URL(a.headers.get('location'));
  assert.equal(u.origin + u.pathname, 'https://hevy.com/oauth/authorize'); assert.equal(u.searchParams.get('redirect_uri'), O + '/api/vuelta');
  assert.equal((await s.entra()).headers.get('location'), '/?conectado');
  assert.deepEqual(await (await s.va('/api/estado')).json(), { dentro: true, usuario: 'prueba', oauth: true, clave: false, auto: false });
  const e = await (await s.va('/api/entrenos?pagina=3')).json(); assert.equal(e.page_count, 3); assert.equal(e.workouts.length, 3);
  await s.va('/api/salir', { metodo: 'POST' }); assert.equal((await s.va('/api/entrenos')).status, 401);
});
test('el navegador nunca ve los accesos ni el secreto', async () => {
  const s = sitio(); await s.entra(); for (const v of s.tarro.values()) assert.ok(!v.includes('acc1') && !v.includes('ref1')); assert.ok(!/acc\d|ref\d/.test(await (await s.va('/api/estado')).text()));
});
test('rechaza una vuelta con el estado cambiado o repetida', async () => {
  const s = sitio(); await s.va('/api/entrar'); assert.equal((await s.va(`/api/vuelta?code=${s.h.codigo()}&state=otro`)).headers.get('location'), '/?error=estado'); assert.equal((await s.va('/api/estado').then(r => r.json())).dentro, false);
});
test('la vuelta de la app que cae en otro navegador se devuelve a la app sin gastar el código', async () => {
  const s = sitio(), a = await s.va('/api/entrar?app=1'), st = new URL(a.headers.get('location')).searchParams.get('state'), code = s.h.codigo(), otro = sitio(); assert.match(st, /^app\./); globalThis.fetch = s.h.fetch;
  const r = await otro.va(`/api/vuelta?code=${code}&state=${st}`), t = await r.text(); assert.equal(r.status, 200); assert.ok(t.includes('package=app.strata.hevy')); assert.ok(t.includes(code)); assert.equal(otro.tarro.size, 0);
  assert.equal((await s.va(`/api/vuelta?code=${code}&state=${st}`)).headers.get('location'), '/?conectado');
  assert.ok(!(await (await otro.va(`/api/vuelta?code=%22%3E%3Cscript%3E&state=${st}`)).text()).includes('<script>'));
});
test('renueva el acceso caducado una sola vez y guarda el nuevo', async () => {
  const s = sitio({}, { dura: 30 }); await s.entra(); s.h.dura = 3600; const v = s.tarro.get('__Host-strata');
  assert.equal((await s.va('/api/entrenos')).status, 200); assert.notEqual(s.tarro.get('__Host-strata'), v); await s.va('/api/rutinas'); assert.equal(s.h.llamadas.filter(l => l[1] === '/api/token').length, 2);
  s.h.accesos.clear(); assert.equal((await s.va('/api/entrenos')).status, 200); // Hevy lo anula antes de tiempo
  s.h.accesos.clear(); s.h.refrescos.clear(); const r = await s.va('/api/entrenos'); assert.equal(r.status, 401); assert.equal(s.tarro.has('__Host-strata'), false);
});
test('crea Strata y luego solo actualiza la suya', async () => {
  const s = sitio(); await s.entra(); assert.equal((await s.va('/api/rutina', { metodo: 'POST', cuerpo: rutina() })).status, 200);
  const r = s.h.rutinas.at(-1); assert.equal(r.title, 'Strata'); const b = rutina(); b.routine.exercises[0].sets[0].reps = 12;
  assert.equal((await s.va('/api/rutina/' + r.id, { metodo: 'PUT', cuerpo: b })).status, 200); assert.equal(r.exercises[0].sets[0].reps, 12); assert.equal(s.h.rutinas.length, 2);
  const x = await s.va('/api/rutina/ajena-0001', { metodo: 'PUT', cuerpo: b }); assert.equal(x.status, 409); assert.equal(s.h.rutinas[0].title, 'Torso'); assert.equal(s.h.rutinas[0].exercises.length, 0);
});
test('no deja escribir otra cosa', async () => {
  const s = sitio(); await s.entra();
  for (const c of [rutina({ title: 'Otra' }), rutina({ exercises: [] }), { routine: null }, rutina({ exercises: [{ exercise_template_id: '../x', sets: [{}] }] }), rutina({ exercises: [{ exercise_template_id: '3D0C7C75', sets: [{ reps: 1.5 }] }] })]) assert.equal((await s.va('/api/rutina', { metodo: 'POST', cuerpo: c })).status, 400);
  assert.equal((await s.va('/api/rutina', { metodo: 'POST', cuerpo: rutina(), cab: { origin: 'https://malo.example' } })).status, 403);
  assert.equal((await s.va('/api/rutina', { metodo: 'POST', cuerpo: rutina(), cab: { 'x-strata': '' } })).status, 403); assert.equal(s.h.rutinas.length, 1);
});
test('avisa del límite de rutinas del plan gratis', async () => {
  const s = sitio({}, { limite: 1 }); await s.entra(); const r = await s.va('/api/rutina', { metodo: 'POST', cuerpo: rutina() }); assert.equal(r.status, 403); assert.equal((await r.json()).error, 'limite');
});
test('clave personal: acepta la buena, rechaza la mala y se puede desactivar', async () => {
  const s = sitio({ HEVY_CLIENT_ID: '' }); assert.equal((await (await s.va('/api/clave', { metodo: 'POST', cuerpo: { clave: '99999999-2222-3333-4444-555555555555' } })).json()).error, 'clave');
  assert.equal((await s.va('/api/clave', { metodo: 'POST', cuerpo: { clave: '11111111-2222-3333-4444-555555555555' } })).status, 200); assert.equal((await s.va('/api/entrenos')).status, 200); assert.ok(![...s.tarro.values()].join().includes('11111111'));
  const t = sitio({ PERMITIR_CLAVE: '0' }); assert.equal((await t.va('/api/clave', { metodo: 'POST', cuerpo: { clave: '11111111-2222-3333-4444-555555555555' } })).status, 403);
});
test('con OAuth configurado ya no se aceptan claves personales', async () => {
  const s = sitio(); assert.equal((await s.va('/api/clave', { metodo: 'POST', cuerpo: { clave: '11111111-2222-3333-4444-555555555555' } })).status, 403);
});
test('si Hevy no acepta el secreto lo dice, y no lo confunde con otra cosa', async () => {
  const s = sitio({ HEVY_CLIENT_SECRET: 'otro' }), err = console.error, log = []; console.error = (...a) => log.push(a.join(' ')); const r = await s.entra(); console.error = err;
  assert.equal(r.headers.get('location'), '/?error=acceso'); assert.ok(log.some(l => l.includes('invalid_client'))); assert.ok(!log.join().includes('otro')); assert.equal((await (await s.va('/api/estado')).json()).dentro, false);
});
test('pide a Hevy solo los cambios desde una fecha', async () => {
  const s = sitio(); await s.entra(); s.h.eventos = [{ t: '2026-12-30T10:00:00Z', type: 'deleted', id: 'w1' }, { t: '2026-11-01T10:00:00Z', type: 'deleted', id: 'w2' }];
  assert.deepEqual((await (await s.va('/api/cambios?desde=2026-12-01T00:00:00Z&pagina=1')).json()).events, [{ type: 'deleted', id: 'w1' }]); assert.equal((await s.va('/api/cambios?desde=ayer')).status, 400);
});
test('sin SESSION_KEY crea su propia clave una vez y la reutiliza', async () => {
  const caja = new Map(); let n = 0; const ll = new Llavero({ storage: { get: async k => caja.get(k), put: async (k, v) => { n++; caja.set(k, v); } } });
  const s = sitio({ SESSION_KEY: undefined, LLAVERO: { idFromName: x => x, get: () => ll } }); await s.entra(); assert.equal((await s.va('/api/entrenos')).status, 200); assert.equal((await ll.fetch()).ok, true); assert.equal(n, 1); assert.ok([...caja.values()][0].length >= 40);
});
test('cuenta sin entrenos y configuración incompleta', async () => {
  const s = sitio({}, { entrenos: 0 }); await s.entra(); assert.equal((await (await s.va('/api/entrenos')).json()).workouts.length, 0);
  const t = sitio({ SESSION_KEY: '', HEVY_CLIENT_ID: '' }); assert.equal((await t.va('/api/clave', { metodo: 'POST', cuerpo: { clave: '11111111-2222-3333-4444-555555555555' } })).status, 500);
});

test('Sotto tiene su rutina, y ni Sotto ni Strata pisan la del otro ni las tuyas', async () => {
  const s = sitio(); await s.entra(); assert.equal((await s.va('/api/rutina', { metodo: 'POST', cuerpo: rutina({ title: 'Sotto · espalda y brazo, 35 min' }) })).status, 200);
  const r = s.h.rutinas.at(-1), pon = (id, title) => s.va('/api/rutina/' + id, { metodo: 'PUT', cuerpo: rutina({ title }) });
  assert.equal((await pon(r.id, 'Sotto · pierna, 40 min')).status, 200); assert.equal((await pon(r.id, 'Strata')).status, 409); assert.equal((await pon('ajena-0001', 'Sotto')).status, 409);
  for (const t of ['Sottovoce', 'Mi Sotto', 'Sotto ·', 'sotto']) assert.equal((await s.va('/api/rutina', { metodo: 'POST', cuerpo: rutina({ title: t }) })).status, 400, t);
});
test('al entrar desde Sotto se vuelve a Sotto', async () => {
  const s = await sitio(); const a = await s.va('/api/entrar?de=sotto'), st = new URL(a.headers.get('location')).searchParams.get('state'); assert.match(st, /^sotto\./);
  const v = await s.va(`/api/vuelta?code=${s.h.codigo()}&state=${st}`); assert.match(v.headers.get('location'), /^\/sotto\/\?conectado/);
});
