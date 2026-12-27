import type { Job } from './notify'

export interface Env {
  DB: D1Database
  JOBS: Queue<Job>
  /** Uploaded files. See files.ts */
  STORE: KVNamespace
  /** Only if R2 is set up. New files then go here */
  FILES?: R2Bucket
  /** Stops uploads sooner than the built-in limit, in MB */
  FILE_LIMIT_MB?: string
  /** The app's address, so push services know who to contact */
  SITE: string
  VAPID_PUBLIC_KEY: string
  VAPID_PRIVATE_KEY: string
  /** 64 hex digits. Stamps review passes. Changing it cancels every pass already given out. */
  REVIEW_KEY: string
  GOOGLE_CLIENT_ID: string
  /** Google Workspace domains allowed to sign in, with commas between them, e.g. goa.bits-pilani.ac.in */
  ALLOWED_DOMAIN: string
  /** Comma-separated. These people appoint presidents and can post anywhere. */
  ADMIN_EMAILS: string
}

export const domains = (env: Env) => (env.ALLOWED_DOMAIN ?? '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean)

/** An error whose message is fit to show the student. */
export class Fail extends Error {
  constructor(readonly status: number, message: string, /** sent along with the message */ readonly more: object = {}) { super(message) }
}

export const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } })

const MAX_BODY = 20000
export async function readJson(req: Request): Promise<any> {
  if (Number(req.headers.get('content-length')) > MAX_BODY) throw new Fail(413, 'That’s too long.')
  const text = await req.text()
  if (text.length > MAX_BODY) throw new Fail(413, 'That’s too long.')
  try { return JSON.parse(text) } catch { throw new Fail(400, 'That request wasn’t understood.') }
}

export function cookie(req: Request, name: string): string {
  for (const part of (req.headers.get('cookie') ?? '').split(/;\s*/)) if (part.startsWith(name + '=')) return part.slice(name.length + 1)
  return ''
}

export const token = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('')
export async function sha(s: string | Uint8Array) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', typeof s === 'string' ? new TextEncoder().encode(s) : (s as Uint8Array<ArrayBuffer>)))].map((b) => b.toString(16).padStart(2, '0')).join('')
}
