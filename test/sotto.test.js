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
function nucleo(LG = 'es') { const c = vm.createContext({ LG, LB: false, L: (a, b) => LG === 'en' ? b : a, navigator: { language: LG }, console }); for (const f of ['datos.js', 'temas.js', 'logica.js', 'sotto/motor.js', 'sotto/voz.js', 'sotto/nucleo.js', 'sotto/demo.js']) vm.runInContext(readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), c); return vm.runInContext('({piensa,propone,sanea,simula,ejemploS,ordenes,porId,clave,minL,AVISO,rutinaS})', c); }
test('la semana respeta minutos, sitio, vetos y músculos descartados', () => {
  const q = nucleo(), D = q.ejemploS(HOY); for (const modo of ['mias', 'sotto']) for (const m of [15, 30, 60, 100]) for (const si of ['g', 'm', 'c', 's']) {
    const S = { P: { modo, min: Array(7).fill(m), lug: Array(7).fill(si), out: ['79D0BB3A'], pri: [1, 1, 1, 1, 1, -1, 1] } }, Q = q.piensa(D, S, HOY), ses = Q.plan[1].dias.filter(x => x.s); assert.ok(ses.length);
    for (const d of ses) { assert.ok(d.s.min <= Math.max(m * 1.1, 14), `${modo} ${si} ${m}: ${d.s.min}`); for (const x of d.s.l) { assert.notEqual(x.e.id, '79D0BB3A'); assert.notEqual(x.e.m[5], 1); if (si !== 'g' && q.porId.has(x.e.id)) assert.ok(x.e.s.includes(si), x.e.n); } } }
});
test('cambiar un día solo cambia ese día', () => { const q = nucleo(), D = q.ejemploS(HOY), S = { P: { min: [40, 0, 40, 0, 40, 0, 0] } }, a = q.piensa(D, S, HOY).plan[1], t = a.dias[1].t; S.P.dia = { [q.clave(t)]: { m: 25, si: 's' } }; const b = q.piensa(D, S, HOY).plan[1]; assert.equal(b.dias.filter(d => d.m).length, 4); assert.equal(b.dias[1].m, 25); assert.equal(b.dias[0].m, 40); });
test('lo que no tiene permiso se propone y no se hace', () => { const q = nucleo(), D = q.ejemploS(HOY), temas = { peso: 1, orden: 1, volumen: 1, equilibrio: 1, cambio: 1, descanso: 1 }, Q = q.piensa(D, { P: { temas } }, HOY); assert.equal(Q.aplico.length, 0); assert.ok(Q.pide); const N = q.piensa(D, { P: { temas: Object.fromEntries(Object.keys(temas).map(k => [k, 0])) } }, HOY); assert.ok(!N.pide && N.mudo); });
test('simular no cambia nada y avisa', () => { for (const lg of ['es', 'en']) { const q = nucleo(lg), D = q.ejemploS(HOY), S = { tono: 2, P: q.propone(D, HOY) }, a = JSON.stringify([D, S]), z = q.simula(D, S, HOY); assert.equal(JSON.stringify([D, S]), a); assert.ok(z.aviso.txt.length > 20); assert.ok(z.cam.length); } });
test('entiende las notas y no lo que no va con él', () => { const q = nucleo(); assert.equal(q.ordenes('me duele el hombro, 30 min'), null); assert.equal(JSON.stringify(q.ordenes('Sotto home 25 min')), '{"m":25,"si":"m"}'); assert.equal(q.ordenes('sotto my knee hurts').pain.rod, 6); });
