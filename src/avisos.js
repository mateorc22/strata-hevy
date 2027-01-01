/* Avisos al móvil (Web Push, RFC 8291 y 8292) sin servicios de terceros: van cifrados para el navegador de cada persona. */
import { b64, de64, firmante } from './comun.js';
const T = t => new TextEncoder().encode(t), une = (...p) => { const o = new Uint8Array(p.reduce((a, x) => a + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
// solo los servicios de avisos de los navegadores: nadie puede usar esto para llamar a otra dirección
const CASAS = /^(fcm\.googleapis\.com|([\w-]+\.)*(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))$/;
export function suscripcion(s) {
  try {
    const u = new URL(s.endpoint); if (u.protocol !== 'https:' || u.port || !CASAS.test(u.hostname) || s.endpoint.length > 900) return null;
    const p = de64(s.keys.p256dh), a = de64(s.keys.auth); if (p.length !== 65 || p[0] !== 4 || a.length !== 16) return null;
    return { endpoint: u.href, keys: { p256dh: b64(p), auth: b64(a) } };
  } catch { return null; }
}
export const publica = k => b64(une(new Uint8Array([4]), de64(k.x), de64(k.y)));
const hkdf = async (sal, clave, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, await crypto.subtle.importKey('raw', clave, 'HKDF', false, ['deriveBits']), n * 8));
export async function cifra(s, texto) {
  const suya = de64(s.keys.p256dh), par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), mia = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const comun = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', suya, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, par.privateKey, 256));
  const ikm = await hkdf(de64(s.keys.auth), comun, une(T('WebPush: info\0'), suya, mia), 32), sal = crypto.getRandomValues(new Uint8Array(16));
  const k = await crypto.subtle.importKey('raw', await hkdf(sal, ikm, T('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']), iv = await hkdf(sal, ikm, T('Content-Encoding: nonce\0'), 12);
  return une(sal, new Uint8Array([0, 0, 16, 0, 65]), mia, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, une(T(texto), new Uint8Array([2])))));
}
/* devuelve false si esa suscripción ya no existe */
export async function manda(env, s, o) {
  const k = await firmante(env), j = x => b64(T(JSON.stringify(x))), cab = j({ typ: 'JWT', alg: 'ES256' }) + '.' + j({ aud: new URL(s.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: 'https://github.com/mateorc22/strata-hevy' });
  const f = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: k.x, y: k.y, d: k.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), T(cab));
  const r = await fetch(s.endpoint, { method: 'POST', headers: { authorization: `vapid t=${cab}.${b64(f)}, k=${publica(k)}`, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '43200', urgency: 'normal' }, body: await cifra(s, JSON.stringify(o)) });
  if (!r.ok && r.status !== 404 && r.status !== 410) console.error('aviso', r.status);
  return r.status !== 404 && r.status !== 410;
}
