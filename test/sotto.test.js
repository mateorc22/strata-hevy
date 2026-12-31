import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const HOY = +new Date('2026-12-31T20:00:00'), DIA = 864e5;
function carga(LG = 'es', LB = false) {
  const c = vm.createContext({ LG, LB, L: (a, b) => LG === 'en' ? b : a, navigator: { language: LG }, console });
  for (const f of ['datos.js', 'temas.js', 'logica.js', 'sotto/motor.js', 'sotto/voz.js', 'sotto/demo.js']) vm.runInContext(readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), c);
  return vm.runInContext('({EJ,analiza,mide,aconseja,logros,comenta,examen,repaso,revisa,prepara,ejemploS,CONSEJO,LOGRO,COMENTA,VEREDICTO,PORQUE,TITULO,MODOS})', c);
}
const muestra = { n: 'N', de: 3, a: 4, r: 5, q: 6.1, w: 7, g: 'Core', s: 8, k: 9, l: ['a', 'b'], otro: { n: 'Z' }, x: 'X', e: 1, t: 2, b: 3, p: 4, m: 5, d: 12, h: 3, f: 2, y: 1 };

test('todos los comentarios existen en tres modos y dos idiomas, sin huecos', () => {
  const T = [...new Set([...readFileSync(new URL('../public/sotto/motor.js', import.meta.url), 'utf8').matchAll(/pon\('(\w+)'/g)].map(m => m[1]))];
  const es = carga('es'), en = carga('en');
  for (const t of T) assert.ok([es.CONSEJO, es.LOGRO, es.COMENTA].some(m => m[t]), 'sin texto: ' + t);
  for (const k of ['CONSEJO', 'LOGRO', 'COMENTA', 'VEREDICTO']) for (const t in es[k]) {
    const a = es[k][t](muestra), b = en[k][t](muestra); assert.equal(a.length, 3); assert.equal(new Set(a).size, 3, t); assert.equal(new Set(b).size, 3, t);
    for (const s of [...a, ...b]) assert.doesNotMatch(s, /undefined|NaN|null|\[object/, t);
    for (const s of b) assert.doesNotMatch(s, /[áéíóúñ¡¿«]/, t);
  }
  for (const t in es.CONSEJO) { assert.ok(es.TITULO[t] && en.TITULO[t], t); assert.doesNotMatch(es.PORQUE[t](muestra) + en.PORQUE[t](muestra), /undefined|NaN/, t); }
});
test('ante cansancio y parones ningún modo pide apretar', () => {
  for (const lg of ['es', 'en']) { const q = carga(lg); for (const t of ['descarga', 'vuelta', 'salto', 'afloja']) for (const s of q.CONSEJO[t](muestra)) assert.doesNotMatch(s, /excusa|aprieta|más fuerte|no excuses|push harder/i); }
});
test('encuentra lo que está escondido en el ejemplo', () => {
  const q = carga(), D = q.ejemploS(HOY), A = q.analiza(D, {}, HOY); A.rev = {}; const M = q.mide(A), C = q.aconseja(M), t = C.map(c => c.t);
  assert.equal(C[0].t, 'orden'); assert.equal(C[0].d.n, 'Remo en polea');
  assert.ok(t.includes('errata')); assert.ok(C.some(c => c.t === 'cambia' && c.d.n === 'Elevación lateral')); assert.ok(C.some(c => c.t === 'salta' && c.d.n === 'Fondos'));
  assert.ok(q.logros(M, 14).length); assert.ok(q.comenta(M).length);
  const ids = C.filter(c => ['sube', 'cambia', 'suma', 'quita', 'rango', 'orden'].includes(c.t)).map(c => c.id); assert.equal(new Set(ids).size, ids.length, 'dos consejos opuestos para un ejercicio');
});
test('la sesión preparada aplica el consejo y no toca la rutina original', () => {
  const q = carga(), D = q.ejemploS(HOY), antes = JSON.stringify(D.r), A = q.analiza(D, {}, HOY); A.rev = {}; const M = q.mide(A), c = q.aconseja(M)[0], s = q.prepara(M, c, [], {}, 'rB');
  assert.equal(s.ap, true); assert.equal(s.l[0].e.id, c.id); assert.equal(JSON.stringify(D.r), antes); assert.equal(q.prepara(M, c, [], {}, 'rA').ap, false);
});
test('el examen no mira el futuro', () => {
  const q = carga(), D = q.ejemploS(HOY), e = q.examen(D, {}, HOY); assert.ok(e.n > 50); assert.ok(e.ok / e.n > .7 && e.ok / e.n < .95);
  const t = HOY - 28 * DIA * 3, corta = { ...D, w: D.w.filter(w => w.a <= t + 46 * DIA) }, f = q.examen(corta, {}, HOY), a = e.o.filter(x => x.t === t), b = f.o.filter(x => x.t === t);
  assert.ok(a.length); assert.deepEqual(JSON.parse(JSON.stringify(a.map(x => x.p))), JSON.parse(JSON.stringify(b.map(x => x.p))));
});
test('revisa sus consejos a los 28 días y no antes', () => {
  const q = carga(), D = q.ejemploS(HOY), A = q.analiza(D, {}, HOY), id = q.EJ.find(e => e.k === 'Prensa de piernas').id;
  assert.equal(q.revisa(A, { t: HOY - 10 * DIA, id, ver: 'lift' }).r, null); assert.equal(q.revisa(A, { t: HOY - 40 * DIA, id, ver: 'lift' }).r, 1);
});
test('con pocos entrenos o ninguno lo dice y no inventa', () => {
  const q = carga(), D = q.ejemploS(HOY); for (const n of [0, 1, 3, 5]) { const A = q.analiza({ ...D, w: D.w.slice(-n || D.w.length) }, {}, HOY); A.rev = {}; const M = q.mide(A); if (n) assert.equal(q.aconseja(M)[0].t, 'datos'); q.comenta(M); q.logros(M); }
  const A = q.analiza({ w: [], r: [] }, {}, HOY); A.rev = {}; const M = q.mide(A); assert.equal(q.aconseja(M)[0].t, 'datos'); assert.equal(q.prepara(M, null, []), null); assert.equal(q.examen({ w: [], r: [] }, {}, HOY).n || 0, 0);
});
