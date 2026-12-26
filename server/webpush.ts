import { importJWK, SignJWT } from 'jose'

/** Web Push: message encryption (RFC 8291) and the server's signature (RFC 8292). */
export interface Target { endpoint: string; p256dh: string; auth: string }

export const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const text = (s: string) => new TextEncoder().encode(s)
function join(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}
async function hkdf(salt: Uint8Array, key: Uint8Array, info: Uint8Array, bytes: number) {
  const k = await crypto.subtle.importKey('raw', key, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8))
}
const EC = { name: 'ECDH', namedCurve: 'P-256' }

/** `fixed` is only for checking against the standard's worked example. */
export async function encrypt(message: string, to: Pick<Target, 'p256dh' | 'auth'>, fixed?: { salt: Uint8Array; pair: CryptoKeyPair }) {
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16))
  const pair = fixed?.pair ?? ((await crypto.subtle.generateKey(EC, true, ['deriveBits'])) as CryptoKeyPair)
  const theirs = unb64(to.p256dh)
  const ours = new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer)
  const theirKey = await crypto.subtle.importKey('raw', theirs, EC, false, [])
  // Cloudflare's types call this field $public, but the standard name is what runs.
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey } as any, pair.privateKey, 256))
  const secret = await hkdf(unb64(to.auth), shared, join(text('WebPush: info\0'), theirs, ours), 32)
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, secret, text('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt'])
  const iv = await hkdf(salt, secret, text('Content-Encoding: nonce\0'), 12)
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(text(message), new Uint8Array([2]))))
  return join(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, sealed)
}

/** One signature works for every phone on the same push service, so each is made once per batch. */
export function signer(env: { VAPID_PUBLIC_KEY: string; VAPID_PRIVATE_KEY: string; SITE: string }, now: number) {
  const made = new Map<string, Promise<string>>()
  const make = async (aud: string) => {
    const p = unb64(env.VAPID_PUBLIC_KEY)
    const key = await importJWK({ kty: 'EC', crv: 'P-256', x: b64(p.slice(1, 33)), y: b64(p.slice(33)), d: env.VAPID_PRIVATE_KEY }, 'ES256')
    const jwt = await new SignJWT({}).setProtectedHeader({ alg: 'ES256', typ: 'JWT' }).setAudience(aud).setSubject(env.SITE).setExpirationTime(Math.floor(now / 1000) + 12 * 3600).sign(key)
    return `vapid t=${jwt}, k=${env.VAPID_PUBLIC_KEY}`
  }
  return (endpoint: string) => {
    const aud = new URL(endpoint).origin
    if (!made.has(aud)) made.set(aud, make(aud))
    return made.get(aud)!
  }
}

/** Only the browsers' own push services, so nobody can make the server call an address of their choice. */
export function isPushService(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return false
  try {
    const u = new URL(endpoint)
    return u.protocol === 'https:' && !u.port && !u.username && (['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'].includes(u.hostname) || /\.(push\.apple\.com|notify\.windows\.com|push\.services\.mozilla\.com)$/.test(u.hostname))
  } catch { return false }
}
