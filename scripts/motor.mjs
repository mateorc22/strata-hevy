// Junta los archivos de cálculo de la página en un módulo para el servidor: los dos piensan con el mismo código.
import { readFileSync, writeFileSync } from 'node:fs';
const F = ['datos.js', 'temas.js', 'logica.js', 'sotto/motor.js', 'sotto/voz.js', 'sotto/nucleo.js'], lee = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
export const texto = () => `/* Generado por scripts/motor.mjs a partir de public/. No lo edites a mano. */
export function motor(LG, LB) {
const L = (es, en) => LG === 'en' ? en : es, navigator = { language: LG };
${F.map(lee).join('\n')}
return { piensa, sanea, rutinaS, firmaR, deRut, cambiosR, ordenes, obedece, diceOrden, pruebaDe, esPrueba, avisoEntreno, avisoDia, avisoSemana, AVISO, compacta, compactaR, fichaH, porId, CAT, clave, dia0, DOW, suya, nomS };
}
`;
if (process.argv[2] === 'escribe') writeFileSync(new URL('../src/motor.gen.js', import.meta.url), texto());
