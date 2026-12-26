import 'fake-indexeddb/auto'
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import { withShared, type SharedEval } from '../src/core/shared'
import { CgDb } from '../src/data/db'
import * as remote from '../src/data/remote'
import { migrate } from './helpers'

// The real server code against a real D1 database. Only Google is pretend.
const SITE = 'https://cg.test'
const DOMAIN = 'goa.bits-pilani.ac.in'
const DAY = 86400000
let mf: Awaited<ReturnType<typeof getPlatformProxy>>, env: any, handle: any, google: CryptoKey, fake: CryptoKey, keys: any
let now = Date.UTC(2027, 0, 10)
const JOBS = { send: async () => {}, sendBatch: async () => {} }

beforeAll(async () => {
  ;({ handle } = await import('../server/index' as string))
  const pair = await generateKeyPair('RS256')
  google = pair.privateKey
  fake = (await generateKeyPair('RS256')).privateKey
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), alg: 'RS256' }] })
  mf = await getPlatformProxy({ persist: false })
  env = { DB: (mf.env as any).DB, JOBS, GOOGLE_CLIENT_ID: 'client', ALLOWED_DOMAIN: DOMAIN, ADMIN_EMAILS: `Vanta@${DOMAIN}` }
  await migrate(env.DB)
})
beforeEach(async () => {
  for (const t of ['scheme_history', 'schemes', 'flags', 'post_history', 'posts', 'roles', 'sessions', 'users']) await env.DB.prepare(`DELETE FROM ${t}`).run()
})
afterEach(() => vi.unstubAllGlobals())
afterAll(() => mf.dispose())

const send = (path: string, init: RequestInit = {}): Promise<Response> => handle(new Request(SITE + path, init), env, keys, now)
const jar = (r: Response, name: string) => r.headers.getSetCookie().find((c) => c.startsWith(name))?.split(';')[0]

async function signIn(who: string, claims: Record<string, unknown> = {}, o: { key?: CryptoKey; aud?: string; state?: string; exp?: number } = {}) {
  const start = await send('/api/auth/start')
  const to = new URL(start.headers.get('location')!)
  const id_token = await new SignJWT({ email: `${who}@${DOMAIN}`, email_verified: true, hd: DOMAIN, name: who, nonce: to.searchParams.get('nonce'), ...claims })
    .setProtectedHeader({ alg: 'RS256' }).setSubject(`g-${who}`).setIssuer('https://accounts.google.com').setAudience(o.aud ?? 'client')
    .setExpirationTime(o.exp ?? now / 1000 + 3600).sign(o.key ?? google)
  const r = await send('/api/auth/callback', {
    method: 'POST', headers: { cookie: jar(start, '__Host-cg_flow')!, origin: 'https://accounts.google.com' },
    body: new URLSearchParams({ state: o.state ?? to.searchParams.get('state')!, id_token }),
  })
  return { result: r.headers.get('location'), cookie: jar(r, '__Host-cg_session') ?? '' }
}
const as = (cookie: string) => async (method: string, path: string, body?: unknown, origin = SITE) => {
  const r = await send('/api/' + path, { method, headers: { cookie, origin }, ...(body ? { body: JSON.stringify(body) } : {}) })
  return { status: r.status, data: (await r.json()) as any, cookie: r.headers.get('set-cookie') }
}
const user = async (who: string) => as((await signIn(who)).cookie)
const quiz = { kind: 'Quiz', code: 'CS F303', title: 'Quiz 2', date: '2027-02-14', start: '16:00', end: '', place: 'LT1', note: 'Ch 1 to 4', link: '', seatLink: '', alerts: [15] }
async function cast() {
  const [vanta, prez, student] = [await user('vanta'), await user('prez'), await user('student')]
  await vanta('POST', 'roles', { email: `Prez@${DOMAIN}`, role: 'president', value: 'cs' })
  return { vanta, prez, student }
}

it('signs in BITS Goa accounts and nobody else', async () => {
  expect((await signIn('a')).result).toBe('/?signin=ok')
  for (const c of [{ hd: undefined }, { hd: 'pilani.bits-pilani.ac.in' }, { email_verified: false }]) expect(await signIn('a', c)).toEqual({ result: '/?signin=wrong-account', cookie: '' })
})
it('refuses tokens that are forged, expired, replayed or meant for another app', async () => {
  const bad = [await signIn('a', {}, { key: fake }), await signIn('a', {}, { aud: 'other' }), await signIn('a', {}, { exp: now / 1000 - 60 }), await signIn('a', {}, { state: 'x' }), await signIn('a', { nonce: 'old' })]
  expect(bad).toEqual(bad.map(() => ({ result: '/?signin=failed', cookie: '' })))
})
it('keeps you signed in for as long as you use the app', async () => {
  const start = now
  const me = await user('a')
  expect((await me('GET', 'me')).cookie).toBeNull()
  for (let i = 0; i < 4; i++) {
    now += 300 * DAY
    const r = await me('GET', 'me')
    expect([r.status, r.cookie]).toEqual([200, expect.stringContaining('Max-Age=34560000')])
  }
  now += 401 * DAY
  expect((await me('GET', 'me')).status).toBe(401)
  now = start
})
it('signing out ends the session on the server too', async () => {
  const me = await user('a')
  await me('POST', 'auth/signout')
  expect((await me('GET', 'me')).status).toBe(401)
})

it('needs sign-in to read, and ignores other websites', async () => {
  expect((await as('')('GET', 'posts')).status).toBe(401)
  const { vanta } = await cast()
  expect((await vanta('POST', 'posts', quiz, 'https://evil.test')).status).toBe(403)
})
it('lets presidents post for their own branch only', async () => {
  const { vanta, prez, student } = await cast()
  const math = { ...quiz, code: 'MATH F211' }
  expect((await prez('POST', 'posts', quiz)).data).toMatchObject({ code: 'CS F303', by: 'prez', version: 1, alerts: [] })
  expect((await prez('POST', 'posts', math)).status).toBe(403)
  expect((await student('POST', 'posts', quiz)).status).toBe(403)
  await vanta('POST', 'roles', { email: `prez@${DOMAIN}`, role: 'course', value: 'MATH F211' })
  expect((await prez('POST', 'posts', math)).status).toBe(200)
  await vanta('DELETE', 'roles', { email: `prez@${DOMAIN}`, role: 'president', value: 'CS' })
  expect((await prez('POST', 'posts', quiz)).status).toBe(403)
})
it('a president picks one rep for each of the first two years, and nothing more', async () => {
  const { vanta, prez, student } = await cast()
  const add = async (who: typeof prez, name: string, role: string, value = 'CS') => (await who('POST', 'roles', { email: `${name}@${DOMAIN}`, role, value })).status
  expect([await add(prez, 'a', 'rep2'), await add(prez, 'a', 'rep2'), await add(prez, 'b', 'rep2'), await add(prez, 'b', 'rep1'), await add(prez, 'c', 'rep1')]).toEqual([200, 200, 409, 200, 409])
  expect([await add(prez, 'x', 'president'), await add(prez, 'x', 'rep2', 'EEE'), await add(prez, 'x', 'course', 'MATH F211'), await add(student, 'x', 'rep1')]).toEqual([403, 403, 403, 403])
  expect([await add(vanta, 'p2', 'president'), await add(vanta, 'e', 'president', 'EEE'), await add(vanta, 'x', 'owner')]).toEqual([409, 200, 400])
  expect((await vanta('POST', 'roles', { email: 'x@gmail.com', role: 'rep1', value: 'CS' })).status).toBe(400)
  await prez('DELETE', 'roles', { email: `a@${DOMAIN}`, role: 'rep2', value: 'CS' })
  expect(await add(prez, 'd', 'rep2')).toBe(200)
  expect((await prez('GET', 'roles')).data.map((r: any) => r.value)).toEqual(['CS', 'CS', 'CS'])
  expect((await vanta('GET', 'roles')).data).toHaveLength(4)
  expect((await student('GET', 'roles')).status).toBe(403)
})
it('each of them posts for their own year only', async () => {
  const { prez } = await cast()
  const [rep2, rep1] = [await user('rep2'), await user('rep1')]
  for (const role of ['rep2', 'rep1']) await prez('POST', 'roles', { email: `${role}@${DOMAIN}`, role, value: 'CS' })
  const post = async (who: typeof prez, code: string) => (await who('POST', 'posts', { ...quiz, code })).status
  const tries = async (who: typeof prez) => [await post(who, 'CS F111'), await post(who, 'CS F213'), await post(who, 'CS F303'), await post(who, 'CS F407'), await post(who, 'MATH F111'), await post(who, 'EEE F211')]
  expect(await tries(prez)).toEqual([403, 403, 200, 200, 403, 403])
  expect(await tries(rep2)).toEqual([403, 200, 403, 403, 403, 403])
  expect(await tries(rep1)).toEqual([200, 403, 403, 403, 200, 403])
  expect((await rep2('POST', 'roles', { email: `x@${DOMAIN}`, role: 'rep1', value: 'CS' })).status).toBe(403)
  expect((await prez('GET', 'log')).data.log.map((l: any) => l.course)).toContain('MATHF111')
})
it('logs every change, only when it happened, and nobody can edit the log', async () => {
  const { vanta, prez, student } = await cast()
  const { data: p } = await prez('POST', 'posts', quiz)
  await prez('PUT', `posts/${p.id}`, { ...p, place: 'LT2' })
  await prez('PUT', `posts/${p.id}`, { ...p, place: 'LT3' }) // out of date, so refused
  await prez('DELETE', `posts/${p.id}`, { version: 2 })
  await vanta('POST', 'posts', { ...quiz, code: 'MATH F211' })
  const { data } = await prez('GET', 'log')
  expect(data.log.map((l: any) => [l.name, l.action, l.target, l.detail])).toEqual([
    ['prez', 'eval.remove', 'CS F303 Quiz 2', '2027-02-14, 4:00 PM, LT2'],
    ['prez', 'eval.edit', 'CS F303 Quiz 2', 'place: LT1 → LT2'],
    ['prez', 'eval.add', 'CS F303 Quiz 2', '2027-02-14, 4:00 PM, LT1'],
    ['vanta', 'role.add', `prez@${DOMAIN}`, 'President, CS'],
  ].concat(data.log.slice(4).map((l: any) => [l.name, l.action, l.target, l.detail])))
  expect(data.log.some((l: any) => l.name === 'vanta' && l.branch !== 'CS')).toBe(false)
  expect((await vanta('GET', 'log')).data.log[0]).toMatchObject({ course: 'MATHF211', branch: 'MATH' })
  expect((await student('GET', 'log')).status).toBe(403)
  await expect(env.DB.prepare('DELETE FROM log').run()).rejects.toThrow('permanent')
  await expect(env.DB.prepare("UPDATE log SET name = 'x'").run()).rejects.toThrow('permanent')
})
it('a president can’t move a post into or out of someone else’s course', async () => {
  const { vanta, prez } = await cast()
  const { data: cs } = await prez('POST', 'posts', quiz)
  const { data: math } = await vanta('POST', 'posts', { ...quiz, code: 'MATH F211' })
  expect((await prez('PUT', `posts/${cs.id}`, { ...cs, code: 'MATH F211' })).status).toBe(403)
  expect((await prez('PUT', `posts/${math.id}`, { ...math, code: 'CS F303' })).status).toBe(403)
  expect((await prez('DELETE', `posts/${math.id}`, { version: 1 })).status).toBe(403)
})
it('refuses broken posts and unsafe links', async () => {
  const { prez } = await cast()
  for (const x of [{ date: '2027-02-30' }, { date: '2027-13-45' }, { kind: 'Reminder' }, { code: '' }, { link: 'javascript:alert(1)' }, { exam: 'MATHF211:Quiz:2027-02-14' }])
    expect((await prez('POST', 'posts', { ...quiz, ...x })).status).toBe(400)
})
it('two people editing can’t undo each other, and the old text is kept', async () => {
  const { vanta, prez } = await cast()
  const { data: p } = await prez('POST', 'posts', quiz)
  expect((await vanta('PUT', `posts/${p.id}`, { ...p, place: 'LT2' })).data).toMatchObject({ version: 2, by: 'vanta', place: 'LT2' })
  expect((await prez('PUT', `posts/${p.id}`, { ...p, place: 'LT3' })).status).toBe(409)
  const old = await env.DB.prepare('SELECT * FROM post_history').first()
  expect([old.version, JSON.parse(old.body).place]).toEqual([1, 'LT1'])
})
it('allows one post per timetable exam, until it’s removed', async () => {
  const { prez } = await cast()
  const mid = { ...quiz, kind: 'Midsem', exam: 'CSF303:Midsem:2027-02-14' }
  const { data: p } = await prez('POST', 'posts', mid)
  expect((await prez('POST', 'posts', mid)).status).toBe(409)
  await prez('DELETE', `posts/${p.id}`, { version: 1 })
  expect((await prez('POST', 'posts', mid)).status).toBe(200)
})
it('shows flags only to people who can fix the post, and an edit clears them', async () => {
  const { prez, student } = await cast()
  const { data: p } = await prez('POST', 'posts', quiz)
  await student('POST', `posts/${p.id}/flags`, { reason: 'wrong room' })
  await student('POST', `posts/${p.id}/flags`, { reason: 'it is LT4' })
  expect((await prez('GET', `posts/${p.id}/flags`)).data).toEqual([{ reason: 'it is LT4', at: now }])
  expect((await student('GET', `posts/${p.id}/flags`)).status).toBe(403)
  expect((await student('GET', 'posts')).data.posts[0].flags).toBeUndefined()
  await prez('PUT', `posts/${p.id}`, { ...p, place: 'LT4' })
  expect((await prez('GET', 'posts')).data.posts[0].flags).toBe(0)
})

it('the app picks up new, changed and removed posts, and keeps them offline', async () => {
  const { prez } = await cast()
  const { cookie } = await signIn('student')
  let online = true
  const asked: string[] = []
  vi.stubGlobal('fetch', (path: string, init: RequestInit) => {
    if (!online) return Promise.reject(new TypeError('offline'))
    asked.push(path)
    return send(path, { ...init, headers: { ...init.headers, cookie, origin: SITE } })
  })
  const db = new CgDb('sync')
  const { data: a } = await prez('POST', 'posts', quiz)
  const { data: b } = await prez('POST', 'posts', { ...quiz, title: 'Quiz 3' })
  await remote.sync(db)
  expect(await db.shared.count()).toBe(2)
  await prez('PUT', `posts/${a.id}`, { ...a, place: 'LT2' })
  await prez('DELETE', `posts/${b.id}`, { version: 1 })
  await remote.sync(db)
  expect((await db.shared.toArray()).map((x) => [x.id, x.place])).toEqual([[a.id, 'LT2']])
  expect(asked.filter((x) => x.includes('posts'))).toEqual(['/api/posts?since=0', '/api/posts?since=2'])
  online = false
  await expect(remote.sync(db)).rejects.toMatchObject({ status: 0 })
  expect(await db.shared.count()).toBe(1)
  online = true
  await remote.signOut(db)
  expect(await db.shared.count()).toBe(0)
  await expect(remote.me()).rejects.toMatchObject({ status: 401 })
})

const scheme = { parts: [{ id: 'm', kind: 'Midsem', name: 'Midsem', weight: 40, best: 1, items: [{ id: 'm1', name: 'Midsem', out: 60, got: 50, guess: false, average: 31 }] }, { id: 'c', kind: 'Compre', name: 'Compre', weight: 60, best: 1, items: [{ id: 'c1', name: 'Compre', out: 90, got: null, guess: false, average: null }] }], goal: { total: 80, grade: 'A' } }
it('a president shares how a course is marked, without their own scores', async () => {
  const { prez, student } = await cast()
  expect((await student('PUT', 'schemes/CS%20F303', { ...scheme, version: 0 })).status).toBe(403)
  expect((await prez('PUT', 'schemes/MATHF211', { ...scheme, version: 0 })).status).toBe(403)
  expect((await prez('PUT', 'schemes/CS%20F303', { parts: scheme.parts.slice(1), version: 0 })).status).toBe(400)
  expect((await prez('PUT', 'schemes/CS%20F303', { ...scheme, version: 0 })).data).toMatchObject({ course: 'CSF303', term: '2026-2', version: 1, by: 'prez' })
  const { data } = await student('GET', 'schemes')
  expect(JSON.stringify(data)).not.toMatch(/"got":50|goal/)
  expect(data.schemes[0].parts[0].items[0].average).toBe(31)
})
it('schemes can’t be overwritten by accident, and can be removed and shared again', async () => {
  const { vanta, prez } = await cast()
  const put = (who: typeof prez, version: number) => who('PUT', 'schemes/CSF303', { ...scheme, version })
  expect([(await put(prez, 0)).status, (await put(vanta, 0)).status, (await put(vanta, 1)).status, (await put(prez, 1)).status]).toEqual([200, 409, 200, 409])
  expect((await prez('DELETE', 'schemes/CSF303', { version: 2 })).status).toBe(200)
  expect((await prez('DELETE', 'schemes/CSF303', { version: 3 })).status).toBe(409)
  expect((await prez('GET', 'schemes?since=2')).data.schemes).toEqual([{ course: 'CSF303', term: '2026-2', version: 3, deleted: true }])
  expect((await put(prez, 0)).data.version).toBe(4)
})
it('the app fetches schemes, and drops last semester’s', async () => {
  const { prez } = await cast()
  const { cookie } = await signIn('student')
  vi.stubGlobal('fetch', (path: string, init: RequestInit) => send(path, { ...init, headers: { ...init.headers, cookie, origin: SITE } }))
  const db = new CgDb('schemes')
  await prez('PUT', 'schemes/CSF303', { ...scheme, version: 0 })
  await remote.sync(db)
  expect((await db.schemes.toArray()).map((s) => s.course)).toEqual(['CSF303'])
  const start = now
  now = Date.UTC(2027, 7, 5)
  await remote.sync(db)
  now = start
  expect(await db.schemes.count()).toBe(0)
})

it('shows only your courses, and joins a shared exam with your own notes', () => {
  const s = { ...quiz, code: 'CS F213', id: 's', kind: 'Midsem', exam: 'CSF213:Midsem:2027-02-14', alerts: [], version: 1, by: 'prez', at: 0 } as SharedEval
  const mine = { ...s, id: 'm', place: 'LT9', note: 'bring calculator', alerts: [60] }
  expect(withShared([], [s], ['MATH F211'])).toEqual([])
  expect(withShared([mine], [s], ['cs f213'])).toMatchObject([{ id: 's', place: 'LT1', note: 'Ch 1 to 4\n\nbring calculator', alerts: [60] }])
})
