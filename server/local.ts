import { exportJWK, generateKeyPair, createLocalJWKSet, SignJWT } from 'jose'
import { startSignIn } from './auth'
import { handle } from './index'
import { domains, type Env } from './http'
import { tidy } from './resources'
import { tidySeating } from './seating'
import { remind, run, type Job } from './notify'

/**
 * For testing on your own computer only: the real server, with a pretend Google.
 * wrangler.jsonc points at index.ts, so none of this is ever deployed.
 */
const PEOPLE = {
  admin: { name: 'Admin (you)', note: 'The owner: does everything, and picks presidents' },
  president: { name: 'CS president', note: 'Looks after CS third year, and picks the two reps' },
  rep2: { name: 'Second-year rep', note: 'Only once the president adds rep2@goa.bits-pilani.ac.in' },
  rep1: { name: 'First-year rep', note: 'Only once the president adds rep1@goa.bits-pilani.ac.in' },
  student: { name: 'Student', note: 'Can read, report mistakes, and add notes and papers' },
  f20259999: { name: 'ARJUN MEHTA', note: 'New here, with a mail like a real one, so setup fills in the ID' },
  f20240321: { name: 'PILANI STUDENT', note: 'The same, with a Pilani mail' },
  outsider: { name: 'Outsider', note: 'Not a BITS account, so sign-in should be refused' },
}
const google = generateLater()
function generateLater() {
  let made: ReturnType<typeof make> | undefined
  const make = async () => {
    const { privateKey, publicKey } = await generateKeyPair('RS256')
    return { privateKey, keys: createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: 'RS256' }] }) }
  }
  return () => (made ??= make())
}

/** Behind the phone tunnel the browser uses https, but the request arrives here as http. */
function seenByBrowser(req: Request): Request {
  const url = new URL(req.url)
  url.protocol = req.headers.get('x-forwarded-proto') === 'https' ? 'https:' : url.protocol
  url.host = req.headers.get('host') ?? url.host
  const headers = new Headers(req.headers)
  // Wrangler has already made the origin http too, when it was this site's own.
  if (url.protocol === 'https:' && headers.get('origin') === `http://${url.host}`) headers.set('origin', url.origin)
  // Safari refuses secure cookies on http://localhost, so here they have plain names.
  const cookie = headers.get('cookie')
  if (cookie) headers.set('cookie', cookie.replace(/(^|;\s*)cg_/g, '$1__Host-cg_'))
  return new Request(url, { method: req.method, headers, body: req.body, redirect: 'manual' })
}
function plainCookies(r: Response): Response {
  const out = new Response(r.body, r)
  const all = r.headers.getSetCookie()
  out.headers.delete('set-cookie')
  for (const c of all) out.headers.append('set-cookie', c.replace('__Host-', '').replace('; Secure', '').replace('SameSite=None', 'SameSite=Lax'))
  return out
}

function choose(req: Request, env: Env): Response {
  const start = startSignIn(req, env)
  const to = new URL(start.headers.get('location')!)
  const hidden = ['state', 'nonce'].map((k) => `<input type="hidden" name="${k}" value="${to.searchParams.get(k)}">`).join('')
  const people = Object.entries(PEOPLE).map(([id, p]) => `<button name="who" value="${id}"><b>${p.name}</b><span>${p.note}</span></button>`).join('')
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pretend sign-in</title>
<style>:root{color-scheme:light dark}body{font:17px/1.45 system-ui;max-width:420px;margin:48px auto;padding:0 16px}form{display:grid;gap:12px}button{font:inherit;text-align:start;display:grid;padding:14px 16px;border:1px solid #8886;border-radius:12px;background:none;color:inherit;cursor:pointer}span{opacity:.7;font-size:15px}</style>
<h1>Pretend sign-in</h1><p>This stands in for Google while you test. Who do you want to be?</p>
<form method="post" action="/api/local/sign-in">${hidden}${people}</form></html>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'set-cookie': start.headers.get('set-cookie')! } })
}

async function pretend(req: Request, env: Env): Promise<Response> {
  const form = await req.formData()
  const who = String(form.get('who')) as keyof typeof PEOPLE
  if (!PEOPLE[who]) return new Response('Choose someone from the list.', { status: 400 })
  const out = who === 'outsider'
  const home = domains(env)[who === 'f20240321' ? 1 : 0] ?? 'pilani.bits-pilani.ac.in'
  const email = out ? 'outsider@example.com' : `${who}@${home}`
  if (who === 'president') await env.DB.prepare("INSERT OR IGNORE INTO roles SELECT ?1, 'president', 'CS', 'local', ?2 WHERE NOT EXISTS (SELECT 1 FROM roles WHERE role = 'president' AND value = 'CS')").bind(email, Date.now()).run()
  const { privateKey, keys } = await google()
  const id_token = await new SignJWT({ email, email_verified: true, name: PEOPLE[who].name, nonce: String(form.get('nonce')), ...(!out && { hd: home }) })
    .setProtectedHeader({ alg: 'RS256' }).setSubject(`local-${who}`).setIssuer('https://accounts.google.com').setAudience(env.GOOGLE_CLIENT_ID).setExpirationTime('5m').sign(privateKey)
  const back = new Request(new URL('/api/auth/callback', req.url), { method: 'POST', headers: { cookie: req.headers.get('cookie') ?? '' }, body: new URLSearchParams({ state: String(form.get('state')), id_token }) })
  return handle(back, env, keys)
}

export default {
  async fetch(raw, env) {
    const req = seenByBrowser(raw)
    const route = `${req.method} ${new URL(req.url).pathname}`
    // Browsers don't treat 0.0.0.0 as this computer, so uploads and notifications wouldn't work there. 127.0.0.1 works, and unlike localhost it can't reach another program over IPv6.
    if (new URL(req.url).hostname === '0.0.0.0' && route === 'GET /api/auth/start') return Response.redirect(req.url.replace('0.0.0.0', '127.0.0.1'), 302)
    return plainCookies(await (route === 'GET /api/auth/start' ? choose(req, env) : route === 'POST /api/local/sign-in' ? pretend(req, env) : handle(req, env)))
  },
  scheduled: async (_, env) => { await remind(env, Date.now()); await tidy(env, Date.now()); await tidySeating(env, Date.now()) },
  queue: async (batch, env) => { for (const m of batch.messages) await run(env, m.body) },
} satisfies ExportedHandler<Env, Job>
