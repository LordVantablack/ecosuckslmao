import type { Env } from './http'

/*
 * Where uploaded files are kept. KV comes with every free Cloudflare account and holds 1 GB.
 * R2 holds 10 GB but wants a card. Once R2 is set up in wrangler.jsonc, new files go there and the old ones still open from KV.
 */
export const putFile = async (env: Env, key: string, bytes: Uint8Array) => { await (env.FILES ?? env.STORE).put(key, bytes) }
export const getFile = async (env: Env, key: string): Promise<ReadableStream | null> =>
  (await env.FILES?.get(key))?.body ?? (await env.STORE.get(key, 'stream'))
export async function deleteFiles(env: Env, keys: string[]) {
  if (!keys.length) return
  await Promise.all([env.FILES?.delete(keys), ...keys.map((k) => env.STORE.delete(k))])
}
/** Uploads stop at this many bytes, just before the free space ends. FILE_LIMIT_MB can lower it. */
export const storageLimit = (env: Env) => Math.min(env.FILES ? 9_500_000_000 : 950_000_000, (Number(env.FILE_LIMIT_MB) || Infinity) * 1e6)
/** The most one person can have here, so nobody can fill it alone. */
export const eachLimit = (env: Env) => (env.FILES ? 300_000_000 : 100_000_000)
