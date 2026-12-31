import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// carga los archivos de la página tal cual, sin navegador
function carga(LG = 'es', LB = false) {
  const c = vm.createContext({ LG, LB, L: (a, b) => LG === 'en' ? b : a, navigator: { language: LG }, console });
  for (const f of ['datos.js', 'temas.js', 'logica.js']) vm.runInContext(readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), c);
  return vm.runInContext('({EJ,CAT,GR,T,ejemplo,analiza,origen,resolver,paraHevy,resumenRutina,cambios,reciente,abandonos,noticias,siguiente,porId})', c);
}
const HOY = new Date('2026-12-31T20:00:00'), base = { goal: null, niv: Array(7).fill(10), si: 'g', para: 0, nov: 0, t: 0, mar: {}, out: [], pain: {} };
const monta = (o = {}, lg, lb) => { const q = carga(lg, lb), A = q.analiza(q.ejemplo(HOY), {}, +HOY), b = A.base.map(Math.round); return { q, A, b, S: { ...base, goal: b.map((v, i) => i === 1 ? v + 4 : i === 4 ? v + 3 : v), ...o } }; };
const plano = x => JSON.parse(JSON.stringify(x));

test('una serie cuenta 1 en el músculo principal y 0,5 en los secundarios', () => {
  const { q } = monta(), a = +HOY - 3 * 864e5, A = q.analiza({ w: [{ id: 'x', t: 'x', a, b: a + 36e5, x: [{ id: '79D0BB3A', t: '', s: [['w', 20, 10, null], ['n', 60, 8, null], ['n', 60, 8, null]] }] }], r: [] }, {}, +HOY);
  assert.deepEqual(plano(A.sem.at(-1).v), [0, 0, 0, 0, 2, 1, 1]);
});
test('el desglose por ejercicios suma lo mismo que la media de partida', () => {
  const { q, A } = monta(); for (let g = 0; g < 7; g++) assert.ok(Math.abs(q.origen(A, g).reduce((a, e) => a + e.v, 0) - A.base[g]) < 1e-9);
});
test('los mismos datos dan siempre la misma rutina', () => {
  const a = monta(), b = monta(); assert.deepEqual(plano(a.q.resolver(a.A, a.S)), plano(b.q.resolver(b.A, b.S)));
});
test('respeta el tiempo, al menos 2 series por ejercicio y 8 por músculo como mucho', () => {
  for (const t of [15, 30, 45, 0]) for (const para of [0, 1]) for (const nov of [0, 1]) {
    const { q, A, S } = monta({ t, para, nov, goal: Array(7).fill(18) }), r = q.resolver(A, S), m = Array(7).fill(0);
    assert.ok(r.l.length); if (t) assert.ok(r.min <= t + 1, `${r.min} min con ${t}`);
    r.l.forEach(e => { assert.ok(e.s >= 2 && e.s <= 4); for (const g in e.e.m) m[g] += e.e.m[g] * e.s; }); m.forEach(v => assert.ok(v <= 8, 'demasiadas series: ' + v));
  }
});
test('una molestia alta saca todo lo que toca esa zona', () => {
  const { q, A, S } = monta({ goal: Array(7).fill(16), nov: 1, pain: { hom: 7 } }), r = q.resolver(A, S); assert.ok(r.l.length); assert.ok(r.l.every(e => e.e.z && !e.e.z.hom)); assert.ok(r.fuera.length);
});
test('cada sitio solo usa lo que hay en él', () => {
  for (const si of ['g', 'm', 'c', 's']) { const { q, A, S } = monta({ si, nov: 1, goal: Array(7).fill(14) }), r = q.resolver(A, S); assert.ok(r.l.length >= 3, si); assert.ok(r.l.every(e => e.e.s.includes(si))); }
});
test('terminar esta semana descuenta lo ya hecho', () => {
  const { q, A, S } = monta({ para: 1, goal: Array(7).fill(10) }), r = q.resolver(A, S), va = A.sem.at(-1).v, i = va.indexOf(Math.max(...va)); assert.ok(va[i] > 0); assert.ok(r.gap[i] <= 10 - Math.round(va[i]));
});
test('la rutina para Hevy tiene el formato que admite su API', () => {
  const { q, A, S } = monta(), r = plano(q.paraHevy(q.resolver(A, S))); assert.equal(r.title, 'Strata');
  r.exercises.forEach(e => { assert.ok(q.porId.has(e.exercise_template_id)); e.sets.forEach(s => { assert.equal(s.type, 'normal'); assert.ok(Number.isInteger(s.reps) || Number.isInteger(s.duration_seconds)); assert.ok(!('rpe' in s)); }); });
});
test('comparar una rutina consigo misma no da cambios', () => {
  const { q, A, S } = monta(), x = q.resumenRutina(q.paraHevy(q.resolver(A, S)).exercises.map(e => ({ id: e.exercise_template_id, t: '', s: e.sets.map(s => ['n', s.weight_kg, s.reps, s.duration_seconds]) }))); assert.equal(q.cambios(x, x).length, 0);
});
test('en libras sube a pesos que existen', () => {
  const { q } = monta({}, 'en', true); for (const lb of [45, 95, 135, 200]) { const n = q.siguiente(lb / 2.20462262) * 2.20462262; assert.ok(n > lb && Math.abs(n / 5 - Math.round(n / 5)) < .01, `${lb} -> ${n}`); }
});
test('en inglés no se cuela español', () => {
  const { q, A, S } = monta({ goal: Array(7).fill(16), nov: 1 }, 'en'), t = JSON.stringify([q.EJ.map(e => e.n), q.GR, q.T.map(t => [t.n, t.fu, t.ab, t.ob, t.hd({ a: 'back', A: 'Back' })]), q.paraHevy(q.resolver(A, S)), q.abandonos(A).map(o => [o.n, o.x]), A.dudas.map(d => [d.t, d.x, d.a])]);
  assert.ok(!/[áéíóúñ¿¡]|\b(series|músculo|entreno|tu|de|una|para|desde)\b/i.test(t.replace(/"series"/g, '')), t.match(/.{30}([áéíóúñ¿¡]|\b(series|músculo|entreno|tu|de|una|para|desde)\b).{30}/i)?.[0]);
});
