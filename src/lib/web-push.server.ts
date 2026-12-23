// Web Push (RFC 8291 aes128gcm + VAPID RFC 8292) só com WebCrypto. Somente servidor.
import { p256 } from '@noble/curves/nist.js';
import { validatedPushEndpoint } from './push-endpoint';

const enc = new TextEncoder();
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const N = BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');

export async function vapidKeys() {
  const seed = process.env['VAPID_PRIVATE_SEED'];
  if (!seed) throw new Error('VAPID_PRIVATE_SEED ausente');
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(seed)));
  const d = (BigInt('0x' + [...h].map(x => x.toString(16).padStart(2, '0')).join('')) % (N - 1n)) + 1n;
  const priv = Uint8Array.from(d.toString(16).padStart(64, '0').match(/../g)!.map(x => parseInt(x, 16)));
  const pub = p256.getPublicKey(priv, false);
  return { priv, pub, publicKey: b64u(pub) };
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const k = await crypto.subtle.importKey('raw', ikm as BufferSource, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: salt as BufferSource, info: info as BufferSource }, k, len * 8));
}

async function vapidAuth(endpoint: string) {
  const { priv, pub, publicKey } = await vapidKeys();
  const jwk = { kty: 'EC', crv: 'P-256', d: b64u(priv), x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33)) };
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:lucasdisouza.15@gmail.com' })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${body}`)));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${publicKey}`;
}

export async function encryptPayload(p256dh: string, authSecret: string, payload: string) {
  const ua = unb64u(p256dh); const auth = unb64u(authSecret);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua as BufferSource, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(enc.encode('WebPush: info\0'), ua, as), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', cek as BufferSource, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce as BufferSource }, k, cat(enc.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);
  return cat(salt, rs, new Uint8Array([65]), as, ct);
}

/** Envia; devolve o status HTTP do serviço de push (404/410 = assinatura morta). */
export async function sendPush(sub: { endpoint: string; p256dh: string; auth: string }, data: { title: string; body: string; path: string; tag?: string; ttlSeconds?: number }) {
  const endpoint = validatedPushEndpoint(sub.endpoint);
  const { ttlSeconds = 300, ...payload } = data;
  const body = await encryptPayload(sub.p256dh, sub.auth, JSON.stringify(payload));
  const res = await fetch(endpoint, { method: 'POST', redirect: 'manual', headers: { Authorization: await vapidAuth(endpoint), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttlSeconds), Urgency: 'high' }, body: body as BodyInit });
  return res.status;
}
