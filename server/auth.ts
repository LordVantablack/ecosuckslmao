import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'
import { COVERED, type HeldRole, type Role } from '../src/core/roles'
import { cookie, domains, Fail, sha, token, type Env } from './http'

export interface User { id: string; email: string; name: string; admin: boolean; roles: HeldRole[] }

export const googleKeys: JWTVerifyGetKey = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))

const SESSION = '__Host-cg_session'
const FLOW = '__Host-cg_flow'
const DAY = 86400000
/** Browsers cap cookies at 400 days. Using the app renews it, so you sign in once per device. */
const KEEP = 400 * DAY
const RENEW = 7 * DAY

const sessionCookie = (t: string, age = KEEP / 1000) => `${SESSION}=${t}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`
// Google returns with a POST from its own site, which only SameSite=None cookies survive.
const flowCookie = (v: string, age = 600) => `${FLOW}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=None`

export function startSignIn(req: Request, env: Env): Response {
  const state = token()
  const nonce = token()
  const to = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  to.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: callbackUrl(req), response_type: 'id_token', response_mode: 'form_post',
    // '*' lists any work or college account, since Google takes only one address here.
    scope: 'openid email profile', hd: domains(env).length === 1 ? domains(env)[0]! : '*', prompt: 'select_account', state, nonce,
  }).toString()
  return new Response(null, { status: 302, headers: { location: to.href, 'set-cookie': flowCookie(`${state}.${nonce}`), 'cache-control': 'no-store' } })
}
const callbackUrl = (req: Request) => new URL('/api/auth/callback', req.url).href

/** Always lands back in the app: /?signin=ok, wrong-account, cancelled or failed. */
export async function finishSignIn(req: Request, env: Env, keys: JWTVerifyGetKey, now: number): Promise<Response> {
  const back = (result: string, session?: string) => {
    const headers = new Headers({ location: `/?signin=${result}`, 'cache-control': 'no-store' })
    headers.append('set-cookie', flowCookie('', 0))
    if (session) headers.append('set-cookie', sessionCookie(session))
    return new Response(null, { status: 303, headers })
  }
  const form = await req.formData().catch(() => null)
  const [state, nonce] = cookie(req, FLOW).split('.')
  if (!form || !state || !nonce || form.get('state') !== state) return back('failed')
  if (form.get('error')) return back(form.get('error') === 'access_denied' ? 'cancelled' : 'failed')

  let claims
  try {
    const checked = await jwtVerify(String(form.get('id_token') ?? ''), keys, {
      algorithms: ['RS256'], audience: env.GOOGLE_CLIENT_ID, issuer: ['https://accounts.google.com', 'accounts.google.com'],
      requiredClaims: ['exp', 'sub'], currentDate: new Date(now),
    })
    claims = checked.payload
  } catch {
    return back('failed')
  }
  if (claims.nonce !== nonce) return back('failed')
  // The hint in startSignIn can be edited by anyone. This is the check that counts.
  if (!domains(env).includes(String(claims.hd ?? '').toLowerCase()) || claims.email_verified !== true || typeof claims.email !== 'string') return back('wrong-account')

  const email = claims.email.toLowerCase()
  const name = String(claims.name || email.split('@')[0]).slice(0, 80)
  const session = token()
  await env.DB.batch([
    env.DB.prepare('INSERT INTO users (id, email, name, created_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (id) DO UPDATE SET email = ?2, name = ?3').bind(claims.sub, email, name, now),
    env.DB.prepare('INSERT INTO sessions (hash, user_id, renewed_at) VALUES (?, ?, ?)').bind(await sha(session), claims.sub, now),
    env.DB.prepare('DELETE FROM sessions WHERE renewed_at < ?').bind(now - KEEP),
  ])
  return back('ok', session)
}

/** Who is asking, plus a fresh cookie when theirs is due for renewal. */
export async function whoIs(req: Request, env: Env, now: number): Promise<{ user: User; session: string; renew?: string }> {
  const t = cookie(req, SESSION)
  const hash = t && (await sha(t))
  const row = hash && (await env.DB.prepare('SELECT u.id, u.email, u.name, s.renewed_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.renewed_at >= ?')
    .bind(hash, now - KEEP).first<{ id: string; email: string; name: string; renewed_at: number }>())
  if (!row) throw new Fail(401, 'Sign in with your BITS account first.')
  // Their own roles, then any rep role in a president's branch that nobody holds. Read on every request, so picking a rep ends the cover at once.
  const { results } = await env.DB.prepare(`SELECT role, value, 0 AS cover FROM roles WHERE email = ?1
    UNION ALL SELECT c.value, p.value, 1 FROM roles p JOIN json_each(?2) c WHERE p.email = ?1 AND p.role = 'president'
      AND NOT EXISTS (SELECT 1 FROM roles r WHERE r.role = c.value AND r.value = p.value)`).bind(row.email, JSON.stringify(COVERED)).all<{ role: Role; value: string; cover: number }>()
  const roles = results.map(({ role, value, cover }): HeldRole => ({ role, value, ...(cover ? { cover: true } : {}) }))
  const admins = (env.ADMIN_EMAILS ?? '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean)
  const user = { id: row.id, email: row.email, name: row.name, admin: admins.includes(row.email), roles }
  if (now - row.renewed_at < RENEW) return { user, session: hash }
  await env.DB.prepare('UPDATE sessions SET renewed_at = ? WHERE hash = ?').bind(now, hash).run()
  return { user, session: hash, renew: sessionCookie(t) }
}

export async function signOut(req: Request, env: Env): Promise<string> {
  await env.DB.prepare('DELETE FROM sessions WHERE hash = ?').bind(await sha(cookie(req, SESSION))).run()
  return sessionCookie('', 0)
}
