// AES-256-GCM for network tokens. Key: ANTZY_TOKEN_KEY (base64, 32 bytes) from env or Vault. Tokens never reach the browser.
import { cfg } from './env.ts';
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let keyP: Promise<CryptoKey> | null = null;
async function key(): Promise<CryptoKey> {
  if (!keyP) keyP = (async () => {
    const k = await cfg('ANTZY_TOKEN_KEY');
    if (!k) throw new Error('ANTZY_TOKEN_KEY is not set');
    const raw = unb64(k);
    if (raw.length !== 32) throw new Error('ANTZY_TOKEN_KEY must be 32 bytes (base64)');
    return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  })();
  return keyP;
}
export async function seal(plain: string | null | undefined): Promise<string | null> {
  if (plain == null || plain === '') return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), new TextEncoder().encode(plain)));
  return 'v1.' + b64(iv) + '.' + b64(ct);
}
export async function open(sealed: string | null | undefined): Promise<string | null> {
  if (!sealed) return null;
  const [v, iv, ct] = sealed.split('.');
  if (v !== 'v1') throw new Error('Unknown token format');
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await key(), unb64(ct));
  return new TextDecoder().decode(pt);
}
export function randomString(n = 32) { return Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join(''); }
export async function pkceChallenge(verifier: string) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  return b64(d).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function hmacHex(secret: string, msg: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const s = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)));
  return Array.from(s, b => b.toString(16).padStart(2, '0')).join('');
}
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
