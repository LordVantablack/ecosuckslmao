import type { JWTVerifyGetKey } from 'jose'
import { deleteAccount, listItems, saveItems } from './account'
import { addBreak, editBreak, listBreaks, removeBreak } from './breaks'
import { finishSignIn, googleKeys, signOut, startSignIn, whoIs } from './auth'
import { Fail, json, readJson, type Env } from './http'
import { remind, removeDevice, run, saveDevice, type Job } from './notify'
import { listProfessors } from './professors'
import { listLog } from './log'
import { addRole, listOpen, listRoles, nameFor, removeRole, volunteer } from './roles'
import { listSchemes, saveScheme } from './schemes'
import { addResource, decideResource, editResource, flagResource, listHandled, listResources, openFile, resourceFlags, sendFile, tidy, withdraw } from './resources'
import { addSeating, flagSeating, keepSeating, listSeating, openSeating, removeSeating, reportedSeating, tidySeating } from './seating'
import { decide, givePasses, listRatings, listReviews, readMine, removeMine, reportReview, reviewQueue, writeNamed, writeReview } from './reviews'
import { addPost, editPost, flagPost, listFlags, listPosts, removePost } from './posts'

export async function handle(req: Request, env: Env, keys: JWTVerifyGetKey = googleKeys, now = Date.now()): Promise<Response> {
  const url = new URL(req.url)
  const route = `${req.method} ${url.pathname}`
  // For an uptime checker. It says whether the app can work, and nothing else.
  if (route === 'GET /api/health') {
    const ok = await env.DB.prepare('SELECT 1 FROM users LIMIT 1').all().then(() => !!(env.GOOGLE_CLIENT_ID && env.ADMIN_EMAILS && env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.REVIEW_KEY), () => false)
    return json({ ok }, ok ? 200 : 503)
  }
  if (route === 'GET /api/auth/start') return startSignIn(req, env)
  if (route === 'POST /api/auth/callback') return finishSignIn(req, env, keys, now)
  try {
    // Another website can't make a signed-in browser change anything here.
    if (req.method !== 'GET' && req.headers.get('origin') !== url.origin) throw new Fail(403, 'That request came from another site.')
    if (route === 'POST /api/auth/signout') return json({}, 200, { 'set-cookie': await signOut(req, env) })
    // Anonymous on purpose: these run before whoIs, so nothing here knows who is asking. See reviews.ts.
    if (route === 'POST /api/reviews/write') return json(await writeReview(env, await readJson(req)))
    if (route === 'POST /api/reviews/mine') return json(await readMine(env, await readJson(req)))
    if (route === 'POST /api/reviews/remove') return json((await removeMine(env, await readJson(req)), {}))
    const { user, session, renew } = await whoIs(req, env, now)
    const out = await signedIn()
    if (out instanceof Response) { if (renew) out.headers.append('set-cookie', renew); return out }
    return json(out, 200, renew ? { 'set-cookie': renew } : {})

    async function signedIn(): Promise<unknown> {
      const [, id = '', part = ''] = /^\/api\/posts\/([\w-]{1,80})(\/flags)?$/.exec(url.pathname) ?? []
      const since = Math.max(0, Math.trunc(Number(url.searchParams.get('since')) || 0))
      if (route === 'GET /api/me') return { email: user.email, name: user.name, admin: user.admin, roles: user.roles, pushKey: env.VAPID_PUBLIC_KEY }
      if (route === 'GET /api/account') return listItems(env, user, since)
      if (route === 'PUT /api/account') return (await saveItems(env, user, await readJson(req), now), {})
      if (route === 'DELETE /api/account') return (await deleteAccount(env, user, now), {})
      if (route === 'GET /api/posts') return listPosts(env, user, since)
      if (route === 'POST /api/posts') return addPost(env, user, await readJson(req), now)
      if (id && !part && req.method === 'PUT') return editPost(env, user, id, await readJson(req), now)
      if (id && !part && req.method === 'DELETE') return (await removePost(env, user, id, (await readJson(req))?.version, now), {})
      if (id && part && req.method === 'POST') return (await flagPost(env, user, id, (await readJson(req))?.reason, now), {})
      if (id && part && req.method === 'GET') return listFlags(env, user, id)
      if (route === 'GET /api/breaks') return listBreaks(env)
      if (route === 'POST /api/breaks') return addBreak(env, user, await readJson(req), now)
      const bid = /^\/api\/breaks\/([\da-f-]{36})$/.exec(url.pathname)?.[1]
      if (bid && req.method === 'PUT') return editBreak(env, user, bid, await readJson(req), now)
      if (bid && req.method === 'DELETE') return (await removeBreak(env, user, bid, (await readJson(req))?.version, now), {})
      if (route === 'GET /api/resources') return listResources(env, user, since)
      if (route === 'POST /api/resources') return addResource(env, user, await readJson(req), now)
      if (route === 'GET /api/resources/handled') return listHandled(env, user)
      const [, rid = '', what = ''] = /^\/api\/resources\/([\da-f-]{36})(\/file|\/state|\/flags)?$/.exec(url.pathname) ?? []
      if (rid) switch (req.method + what) {
        case 'PUT/file': return sendFile(env, user, rid, req, now)
        case 'GET/file': return openFile(env, user, rid)
        case 'PUT/state': return decideResource(env, user, rid, await readJson(req), now)
        case 'POST/flags': return (await flagResource(env, user, rid, (await readJson(req))?.reason, now), {})
        case 'GET/flags': return resourceFlags(env, user, rid)
        case 'PUT': return editResource(env, user, rid, await readJson(req), now)
        case 'DELETE': return (await withdraw(env, user, rid, now), {})
      }
      const of = url.searchParams.get('of') ?? ''
      if (route === 'GET /api/seating') return of ? listSeating(env, user, of) : reportedSeating(env, user)
      if (route === 'POST /api/seating') return addSeating(env, user, of, url.searchParams.get('name') ?? '', req, now)
      const [, sid = '', step = ''] = /^\/api\/seating\/([\da-f-]{36})(\/flags|\/keep)?$/.exec(url.pathname) ?? []
      if (sid) switch (req.method + step) {
        case 'GET': return openSeating(env, sid)
        case 'DELETE': return (await removeSeating(env, user, sid, now), {})
        case 'POST/flags': return (await flagSeating(env, user, sid, (await readJson(req))?.reason), {})
        case 'POST/keep': return (await keepSeating(env, user, sid, now), {})
      }
      if (route === 'PUT /api/push') return (await saveDevice(env, user, session, await readJson(req), now), {})
      if (route === 'DELETE /api/push') return (await removeDevice(env, user, (await readJson(req))?.endpoint), {})
      if (route === 'GET /api/schemes') return listSchemes(env, since, now)
      const code = /^\/api\/schemes\/([\w%-]{1,30})$/.exec(url.pathname)?.[1]
      if (code && req.method === 'PUT') return saveScheme(env, user, plain(code), await readJson(req), now)
      if (code && req.method === 'DELETE') return saveScheme(env, user, plain(code), await readJson(req), now, true)
      if (route === 'POST /api/reviews/write-named') return writeNamed(env, user, await readJson(req))
      if (route === 'POST /api/reviews/passes') return givePasses(env, user, await readJson(req))
      if (route === 'GET /api/reviews') return reviewQueue(env, user)
      if (route === 'GET /api/reviews/ratings') return listRatings(env)
      const about = /^\/api\/reviews\/of\/([\w%-]{1,30})$/.exec(url.pathname)?.[1]
      if (about && req.method === 'GET') return listReviews(env, plain(about))
      const [, review = '', act = ''] = /^\/api\/reviews\/([\w-]{36})\/(report|decide)$/.exec(url.pathname) ?? []
      if (review && req.method === 'POST') return (await (act === 'report' ? reportReview(env, user, review, await readJson(req)) : decide(env, user, review, await readJson(req), now)), {})
      if (route === 'GET /api/professors') return listProfessors(env)
      if (route === 'GET /api/roles') return listRoles(env, user)
      if (route === 'GET /api/roles/name') return nameFor(env, user, url.searchParams.get('email') ?? '')
      if (route === 'GET /api/roles/open') { const l = (k: string) => (url.searchParams.get(k) ?? '').split(',').filter(Boolean); return listOpen(env, l('courses'), l('branches')) }
      if (route === 'POST /api/roles/volunteer') return (await volunteer(env, user, await readJson(req), now), {})
      if (route === 'POST /api/roles') return (await addRole(env, user, await readJson(req), now), {})
      if (route === 'DELETE /api/roles') return (await removeRole(env, user, await readJson(req), now), {})
      if (route === 'GET /api/log') return listLog(env, user, Math.trunc(Number(url.searchParams.get('before')) || 0), url.searchParams.get('branch') ?? '')
      throw new Fail(404, 'There’s nothing here.')
    }
  } catch (err) {
    if (err instanceof Fail) return json({ error: err.message, ...err.more }, err.status)
    console.error(err)
    return json({ error: 'Something went wrong on our side. Try again.' }, 500)
  }
}

const plain = (s: string) => { try { return decodeURIComponent(s) } catch { throw new Fail(400, 'That course code doesn’t look right.') } }

export default {
  fetch: (req, env) => handle(req, env),
  scheduled: async (_, env) => { await remind(env, Date.now()); await tidy(env, Date.now()); await tidySeating(env, Date.now()) },
  // One job per run (see wrangler.jsonc). If it throws, Cloudflare tries it again.
  queue: async (batch, env) => { for (const m of batch.messages) await run(env, m.body) },
} satisfies ExportedHandler<Env, Job>
