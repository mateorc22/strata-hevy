import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// carga los archivos de la página tal cual, sin navegador
function carga(LG = 'es', LB = false) {
  const c = vm.createContext({ LG, LB, L: (a, b) => LG === 'en' ? b : a, navigator: { language: LG }, console });
  for (const f of ['datos.js', 'temas.js', 'logica.js']) vm.runInContext(readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), c);
  return vm.runInContext('({EJ,CAT,GR,T,ejemplo,analiza,origen,total,elige,reparte,sesion,hechasR,descanso,equilibrio,paraHevy,resumenRutina,cambios,reciente,abandonos,noticias,siguiente,porId})', c);
}
const HOY = new Date('2026-12-31T20:00:00'), base = { goal: null, niv: Array(7).fill(10), si: 'g', para: 0, nov: 0, mar: {}, out: [], pain: {} };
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
  const a = monta(), b = monta(); assert.deepEqual(plano(a.q.total(a.A, a.S)), plano(b.q.total(b.A, b.S)));
});
test('el total no depende del tiempo y el reparto conserva series y minutos', () => {
  for (const si of ['g', 'm', 'c', 's']) for (const nov of [0, 1, 2]) for (const dur of [20, 30, 45, 60, 90]) {
    const { q, A, S } = monta({ si, nov, goal: Array(7).fill(16) }), t = q.total(A, S), D = q.reparte(A, S, t, dur); if (!t.series) continue;
    assert.ok(D.length); assert.equal(D.flatMap(d => d.l).reduce((a, x) => a + x[1], 0), t.series); assert.ok(Math.abs(D.reduce((a, d) => a + d.min, 0) - t.min) < 1);
    for (const d of D) { assert.ok(d.min <= dur * 1.06 + .1, `${d.min} con ${dur}`); const m = Array(7).fill(0); d.l.forEach(([id, s]) => { assert.ok(s >= 1 && s <= 4); const e = q.porId.get(id); for (const g in e.m) m[g] += e.m[g] * s; }); m.forEach(v => assert.ok(v <= 8)); assert.equal(new Set(d.l.map(x => x[0])).size, d.l.length); }
  }
});
test('la vía rápida no tarda más que las otras si llega igual', () => {
  for (const si of ['g', 'm', 'c', 's']) { const { q, A, S } = monta({ si, goal: Array(7).fill(14) }), r = q.total(A, S, 2); for (const m of [0, 1]) { const o = q.total(A, S, m); assert.ok(Math.floor(r.falta) < Math.floor(o.falta) || r.min <= o.min); } }
});
test('los de siempre no propone nada que no hayas hecho', () => {
  const { q, A, S } = monta({ goal: Array(7).fill(16) }); assert.ok(q.total(A, S, 0).l.every(x => A.H.has(x.e.id))); assert.ok(q.total(A, S, 1).l.some(x => !A.H.has(x.e.id)));
});
test('una sesión sustituye lo que molesta y cuenta las hechas', () => {
  const { q, A, S } = monta({ goal: Array(7).fill(16) }), D = q.reparte(A, S, q.total(A, S), 60), x = D.find(d => d.l.some(([id]) => q.porId.get(id).z.hom)).l, r = q.sesion(A, { ...S, pain: { hom: 8 } }, x);
  assert.ok(r.l.every(l => !l.e.z.hom)); const w = A.W.at(-1), R = { ini: w.a - 1, ids: [w.r], ses: D, mas: 0 }; assert.equal(q.hechasR(A, R), 1); assert.equal(q.hechasR(A, { ...R, ini: w.a + 1 }), 0);
});
test('el descanso va de cargado a listo', () => {
  const q = carga(), a = +HOY - 36e5 * 5, w = h => ({ w: [{ id: 'x', t: 'x', a: a - h * 36e5, b: +HOY - h * 36e5, x: [{ id: '79D0BB3A', t: '', s: Array(8).fill(['n', 60, 8, null]) }] }], r: [] });
  assert.equal(q.descanso(q.analiza(w(2), {}, +HOY))[4].e, 0); assert.equal(q.descanso(q.analiza(w(90), {}, +HOY))[4].e, 2); assert.equal(q.descanso(q.analiza(w(2), {}, +HOY))[0].e, 2);
});
test('una molestia alta saca todo lo que toca esa zona', () => {
  const { q, A, S } = monta({ goal: Array(7).fill(16), nov: 1, pain: { hom: 7 } }), r = q.total(A, S); assert.ok(r.l.length); assert.ok(r.l.every(e => e.e.z && !e.e.z.hom)); assert.ok(r.fuera.length);
});
test('cada sitio solo usa lo que hay en él', () => {
  for (const si of ['g', 'm', 'c', 's']) { const { q, A, S } = monta({ si, nov: 1, goal: Array(7).fill(14) }), r = q.total(A, S); assert.ok(r.l.length >= 3, si); assert.ok(r.l.every(e => e.e.s.includes(si))); }
});
test('terminar esta semana descuenta lo ya hecho', () => {
  const { q, A, S } = monta({ para: 1, goal: Array(7).fill(10) }), r = q.total(A, S), va = A.sem.at(-1).v, i = va.indexOf(Math.max(...va)); assert.ok(va[i] > 0); assert.ok(r.gap[i] <= 10 - Math.round(va[i]));
});
test('la rutina para Hevy tiene el formato que admite su API', () => {
  const { q, A, S } = monta(), r = plano(q.paraHevy(q.total(A, S))); assert.equal(r.title, 'Strata');
  r.exercises.forEach(e => { assert.ok(q.porId.has(e.exercise_template_id)); e.sets.forEach(s => { assert.equal(s.type, 'normal'); assert.ok(Number.isInteger(s.reps) || Number.isInteger(s.duration_seconds)); assert.ok(!('rpe' in s)); }); });
});
test('comparar una rutina consigo misma no da cambios', () => {
  const { q, A, S } = monta(), x = q.resumenRutina(q.paraHevy(q.total(A, S)).exercises.map(e => ({ id: e.exercise_template_id, t: '', s: e.sets.map(s => ['n', s.weight_kg, s.reps, s.duration_seconds]) }))); assert.equal(q.cambios(x, x).length, 0);
});
test('en libras sube a pesos que existen', () => {
  const { q } = monta({}, 'en', true); for (const lb of [45, 95, 135, 200]) { const n = q.siguiente(lb / 2.20462262) * 2.20462262; assert.ok(n > lb && Math.abs(n / 5 - Math.round(n / 5)) < .01, `${lb} -> ${n}`); }
});
test('en inglés no se cuela español', () => {
  const { q, A, S } = monta({ goal: Array(7).fill(16), nov: 1 }, 'en'), t = JSON.stringify([q.EJ.map(e => e.n), q.GR, q.T.map(t => [t.n, t.fu, t.ab, t.ob, t.hd({ a: 'back', A: 'Back' })]), q.paraHevy(q.total(A, S)), q.abandonos(A).map(o => [o.n, o.x]), A.dudas.map(d => [d.t, d.x, d.a])]);
  assert.ok(!/[áéíóúñ¿¡]|\b(series|músculo|entreno|tu|de|una|para|desde)\b/i.test(t.replace(/"series"/g, '')), t.match(/.{30}([áéíóúñ¿¡]|\b(series|músculo|entreno|tu|de|una|para|desde)\b).{30}/i)?.[0]);
});
