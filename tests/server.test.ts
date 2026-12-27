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
  env = { DB: (mf.env as any).DB, JOBS, STORE: (mf.env as any).STORE, GOOGLE_CLIENT_ID: 'client', ALLOWED_DOMAIN: DOMAIN, ADMIN_EMAILS: `Vanta@${DOMAIN}` }
  await migrate(env.DB)
})
beforeEach(async () => {
  for (const t of ['breaks', 'seating_flags', 'seating', 'resource_flags', 'resource_sketch', 'resources', 'scheme_history', 'schemes', 'flags', 'post_history', 'posts', 'roles', 'sessions', 'users']) await env.DB.prepare(`DELETE FROM ${t}`).run()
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
  expect((await prez('POST', 'posts', quiz)).data).toMatchObject({ code: 'CS F303', by: 'CS president', version: 1, alerts: [] })
  expect((await prez('POST', 'posts', math)).status).toBe(403)
  expect((await student('POST', 'posts', quiz)).status).toBe(403)
  await vanta('POST', 'roles', { email: `prez@${DOMAIN}`, role: 'course', value: 'MATH F211' })
  expect((await prez('POST', 'posts', math)).status).toBe(200)
  await vanta('DELETE', 'roles', { email: `prez@${DOMAIN}`, role: 'president', value: 'CS' })
  expect((await prez('POST', 'posts', quiz)).status).toBe(403)
})
it('lets anyone take on what nobody looks after, with no approval', async () => {
  const { vanta, prez, student } = await cast()
  const take = async (who: typeof prez, role: string, value: string) => (await who('POST', 'roles/volunteer', { role, value })).status
  const open = async () => (await student('GET', 'roles/open?courses=CSF213,MATHF211,HSSF236&branches=CS,EEE')).data.open.map((r: any) => `${r.role} ${r.value}`)
  // CS has a president, who covers its courses and both its years.
  expect(await open()).toEqual(['rep2 EEE', 'course MATHF211', 'course HSSF236'])
  expect([await take(student, 'course', 'CS F213'), await take(student, 'rep2', 'CS'), await take(student, 'president', 'EEE'), await take(student, 'rep1', 'ZZZ'), await take(student, 'rep1', 'EEE')]).toEqual([409, 409, 403, 403, 409])
  expect((await student('POST', 'posts', { ...quiz, code: 'MATH F211' })).status).toBe(403)
  expect([await take(student, 'course', 'MATH F211'), await take(prez, 'course', 'MATH F211'), await take(student, 'rep2', 'EEE')]).toEqual([200, 409, 200])
  expect((await student('POST', 'posts', { ...quiz, code: 'MATH F211' })).status).toBe(200)
  expect((await vanta('GET', 'roles')).data.filter((r: any) => r.volunteer)).toHaveLength(2)
  // Stopping needs nobody. Being removed means someone has to add them back.
  const me = (await student('GET', 'me')).data.email
  expect((await student('DELETE', 'roles', { email: me, role: 'rep2', value: 'EEE' })).status).toBe(200)
  expect(await take(student, 'rep2', 'EEE')).toBe(200)
  await vanta('DELETE', 'roles', { email: me, role: 'course', value: 'MATH F211' })
  expect(await take(student, 'course', 'MATH F211')).toBe(403)
  expect((await vanta('POST', 'roles', { email: me, role: 'course', value: 'MATH F211' })).status).toBe(200)
})
it('volunteers have three things at most, all real, and none once someone has removed them', async () => {
  const [vanta, a, b] = [await user('vanta'), await user('a'), await user('b')]
  const take = async (who: typeof a, role: string, value: string) => (await who('POST', 'roles/volunteer', { role, value })).status
  const drop = (role: string, value: string) => vanta('DELETE', 'roles', { email: `a@${DOMAIN}`, role, value })
  expect([await take(a, 'course', 'CS F999'), await take(a, 'rep1', 'EEE'), await take(a, 'rep2', 'EEE'), await take(a, 'course', 'MATH F211'), await take(a, 'rep2', 'ME')]).toEqual([403, 200, 200, 200, 409])
  // Being picked for something doesn't count towards the three.
  expect((await vanta('POST', 'roles', { email: `b@${DOMAIN}`, role: 'rep2', value: 'CS' })).status).toBe(200)
  expect([await take(b, 'rep2', 'ME'), await take(b, 'rep2', 'CHE'), await take(b, 'rep2', 'ECE'), await take(b, 'rep2', 'MATH')]).toEqual([200, 200, 200, 409])
  // Not a course of the year they lost, nor first year through another branch.
  await drop('rep1', 'EEE'); await drop('rep2', 'EEE')
  expect([await take(a, 'course', 'EEE F211'), await take(a, 'rep1', 'MATH')]).toEqual([403, 403])
  await vanta('POST', 'roles', { email: `a@${DOMAIN}`, role: 'course', value: 'EEE F211' })
  expect(await take(a, 'rep1', 'MATH')).toBe(200)
  // Deleting the account frees every place, and the log says so.
  expect((await a('DELETE', 'account')).status).toBe(200)
  expect((await vanta('GET', 'roles')).data.filter((r: any) => r.email === `a@${DOMAIN}`)).toEqual([])
  expect((await vanta('GET', 'log')).data.log.filter((l: any) => l.action === 'role.leave' && l.email === `a@${DOMAIN}`)).toHaveLength(3)
  expect(await take(b, 'course', 'MATH F211')).toBe(409)
})
it('first year is every branch’s, so one volunteer has it for all of them, and only while nobody is picked', async () => {
  const [vanta, a, b] = [await user('vanta'), await user('a'), await user('b')]
  const take = async (who: typeof a, value: string) => (await who('POST', 'roles/volunteer', { role: 'rep1', value })).status
  expect([await take(a, 'EEE'), await take(b, 'CS')]).toEqual([200, 409])
  await a('DELETE', 'roles', { email: `a@${DOMAIN}`, role: 'rep1', value: 'EEE' })
  await vanta('POST', 'roles', { email: `p@${DOMAIN}`, role: 'president', value: 'CS' })
  expect(await take(b, 'EEE')).toBe(409)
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
  let n = 0 // a name each, because the same quiz can't be posted twice
  const post = async (who: typeof prez, code: string) => (await who('POST', 'posts', { ...quiz, code, title: `Quiz ${++n}` })).status
  const tries = async (who: typeof prez) => [await post(who, 'CS F111'), await post(who, 'CS F213'), await post(who, 'CS F303'), await post(who, 'CS F407'), await post(who, 'MATH F111'), await post(who, 'EEE F211')]
  expect(await tries(prez)).toEqual([403, 403, 200, 200, 403, 403])
  expect(await tries(rep2)).toEqual([403, 200, 403, 403, 403, 403])
  expect(await tries(rep1)).toEqual([200, 403, 403, 403, 200, 403])
  expect((await rep2('POST', 'roles', { email: `x@${DOMAIN}`, role: 'rep1', value: 'CS' })).status).toBe(403)
  expect((await prez('GET', 'log')).data.log.map((l: any) => l.course)).toContain('MATHF111')
})
it('a president covers a year with no rep, only in their branch and only until someone is picked', async () => {
  const { vanta, prez } = await cast()
  await vanta('POST', 'roles', { email: `e@${DOMAIN}`, role: 'president', value: 'EEE' })
  let n = 0 // a name each, because the same quiz can't be posted twice
  const post = async (who: typeof prez, code: string) => (await who('POST', 'posts', { ...quiz, code, title: `Quiz ${++n}` })).status
  const tries = async () => [await post(prez, 'CS F111'), await post(prez, 'CS F213'), await post(prez, 'CS F303'), await post(prez, 'EEE F211')]
  const pick = (method: string, role: string) => prez(method, 'roles', { email: `${role}@${DOMAIN}`, role, value: 'CS' })
  const held = async () => (await prez('GET', 'me')).data.roles
  const own = { role: 'president', value: 'CS' }
  expect(await tries()).toEqual([200, 200, 200, 403])
  expect(await held()).toEqual(expect.arrayContaining([own, { role: 'rep2', value: 'CS', cover: true }, { role: 'rep1', value: 'CS', cover: true }]))
  expect((await prez('GET', 'roles')).data).toHaveLength(1) // covering doesn't fill the place
  await pick('POST', 'rep2')
  expect(await tries()).toEqual([200, 403, 200, 403])
  await pick('POST', 'rep1')
  expect(await tries()).toEqual([403, 403, 200, 403])
  expect(await held()).toEqual([own])
  await pick('DELETE', 'rep2')
  expect(await tries()).toEqual([403, 200, 200, 403])
  await vanta('DELETE', 'roles', { email: `prez@${DOMAIN}`, role: 'president', value: 'CS' })
  expect([await held(), await tries()]).toEqual([[], [403, 403, 403, 403]])
})
it('the owner can read one branch’s log, and a president only ever their own', async () => {
  const { vanta, prez, student } = await cast()
  await vanta('POST', 'roles', { email: `e@${DOMAIN}`, role: 'president', value: 'EEE' })
  const seen = async (who: typeof prez, q = '') => [...new Set((await who('GET', `log${q}`)).data.log.map((l: any) => l.branch))]
  // The log can't be emptied, so other tests' entries are here too.
  expect(await seen(vanta)).toEqual(expect.arrayContaining(['CS', 'EEE']))
  expect(await seen(vanta, '?branch=EEE')).toEqual(['EEE'])
  expect(await seen(prez, '?branch=EEE')).not.toContain('EEE')
  expect((await student('GET', 'log?branch=CS')).status).toBe(403)
})
it('shows whose address it is only to people who can pick someone', async () => {
  const { prez, student } = await cast()
  const ask = (who: typeof prez, email: string) => who('GET', `roles/name?email=${encodeURIComponent(email)}`)
  expect((await ask(prez, `Student@${DOMAIN} `)).data).toEqual({ name: 'student' })
  expect((await ask(prez, `new@${DOMAIN}`)).data).toEqual({ name: null })
  expect((await ask(student, `prez@${DOMAIN}`)).status).toBe(403)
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
it('turns away a quiz someone has already posted, unless it has a name of its own', async () => {
  const { vanta, prez } = await cast()
  const { data: p } = await prez('POST', 'posts', { ...quiz, title: '' })
  expect((await vanta('POST', 'posts', { ...quiz, title: '' })).status).toBe(409)
  expect((await vanta('POST', 'posts', { ...quiz, title: '', start: '', end: '' })).status).toBe(409)
  expect((await vanta('POST', 'posts', { ...quiz, title: 'Quiz 9' })).status).toBe(200)
  expect((await vanta('POST', 'posts', { ...quiz, title: '', date: '2027-02-15' })).status).toBe(200)
  await prez('DELETE', `posts/${p.id}`, { version: 1 })
  await vanta('DELETE', `posts/${(await vanta('GET', 'posts')).data.posts.find((x: any) => x.title === 'Quiz 9').id}`, { version: 1 })
  expect((await vanta('POST', 'posts', { ...quiz, title: '' })).status).toBe(200)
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

// --- handouts, notes and papers -----------------------------------------------
const pdf = (s: string) => new TextEncoder().encode(`%PDF-1.7\n${s}\n%%EOF\n`)
const hash = async (b: Uint8Array) => Buffer.from(await crypto.subtle.digest('SHA-256', b as BufferSource)).toString('hex')
const paper = { courses: ['CS F363'], kind: 'paper', exam: 'Midsem', year: 2025, sem: 1, title: '' }
const numbers = (n: number) => Array.from({ length: 16 }, (_, k) => k * 2 ** 32 + n)
async function people() {
  const { prez, student } = await cast()
  const cookie = (await signIn('student')).cookie, chief = (await signIn('prez')).cookie
  const put = (c: string) => async (id: string, b: Uint8Array) => { const r = await send(`/api/resources/${id}/file`, { method: 'PUT', headers: { cookie: c, origin: SITE, 'content-length': String(b.length) }, body: b as BodyInit }); return { status: r.status, data: (await r.json()) as any } }
  const get = (c: string) => (id: string) => send(`/api/resources/${id}/file`, { headers: { cookie: c } })
  const upload = async (b: Uint8Array, x: object = {}, f: object = {}, who = student, c = cookie) => {
    const a = await who('POST', 'resources', { ...paper, ...x, file: { sha: await hash(b), size: b.length, pages: 2, ...f } })
    return a.status === 200 ? put(c)(a.data.id, b) : a
  }
  return { prez, student, other: await user('other'), otherCookie: (await signIn('other')).cookie, put, get, upload, cookie, chief }
}
const actions = async () => (await env.DB.prepare('SELECT action, name FROM log ORDER BY id').all()).results.map((r: any) => `${r.name} ${r.action}`)

it('an upload that passes the checks is open to everyone signed in, and only its managers see who sent it', async () => {
  const p = await people()
  const from = (await actions()).length
  const { status, data: r } = await p.upload(pdf('one'), {}, { terms: 'Heap <script> heap' })
  expect([status, r]).toMatchObject([200, { state: 'live', mine: true, courses: ['CSF363'], pages: 2, terms: 'heap script heap' }])
  const list = (await p.other('GET', 'resources')).data
  expect(list.resources).toHaveLength(1)
  expect(JSON.stringify(list)).not.toMatch(/student|same|sha/)
  expect((await p.prez('GET', 'resources')).data.resources[0].by).toBe('student')
  expect((await p.other('GET', 'resources/handled')).data).toEqual({ mine: [], reported: [], gone: [] })
  const file = await p.get(p.otherCookie)(r.id)
  expect(new Uint8Array(await file.arrayBuffer())).toEqual(pdf('one'))
  expect(file.headers.get('content-type')).toBe('application/pdf')
  expect(file.headers.get('content-disposition')).toBe('inline; filename="CS F363 Midsem paper, 2025-26 Sem 1.pdf"')
  expect((await send(`/api/resources/${r.id}/file`)).status).toBe(401)
  // only whoever sent it can take it back, and phones that have it are told to drop it
  expect((await p.other('DELETE', `resources/${r.id}`)).status).toBe(403)
  expect((await p.prez('DELETE', `resources/${r.id}`)).status).toBe(403)
  expect((await p.student('DELETE', `resources/${r.id}`)).status).toBe(200)
  expect((await p.other('GET', `resources?since=${list.next}`)).data.resources).toEqual([{ id: r.id, deleted: true }])
  expect(await env.STORE.get(r.id)).toBeNull()
  expect((await p.student('GET', 'resources/handled')).data.mine).toEqual([])
  expect((await actions()).slice(from)).toEqual([]) // nobody's own uploads are logged
  expect((await p.upload(pdf('one'))).status).toBe(200)
})
it('blocks repeat files and links, however they come back', async () => {
  const p = await people()
  const original = await hash(pdf('big original'))
  await p.upload(pdf('shrunk'), {}, { from: original, sketch: numbers(5) })
  const again = [
    await p.upload(pdf('shrunk'), { courses: ['MATH F211'] }), // the copy we keep
    await p.upload(pdf('shrunk differently'), {}, { from: original }), // the same original, shrunk by another phone
    await p.upload(pdf('big original')),
  ]
  expect(again.map((r) => r.status)).toEqual([409, 409, 409])
  expect(again[0]!.data.error).toBe('Already here: CS F363 Midsem paper, 2025-26 Sem 1.')
  expect(again[0]!.data.there).toMatch(/^[\da-f-]{36}$/) // so the app can open it
  const near = await p.upload(pdf('re-saved'), {}, { sketch: [...numbers(5).slice(0, 13), ...numbers(9).slice(13)] })
  expect([near.status, near.data.alike]).toEqual([409, true])
  // another year's handout can be nearly the same, so only a perfect match is questioned
  expect((await p.upload(pdf('last year'), { year: 2024 }, { sketch: [...numbers(5).slice(0, 13), ...numbers(9).slice(13)] })).status).toBe(200)
  expect((await p.upload(pdf('re-saved'), { different: true }, { sketch: numbers(5) })).status).toBe(200)
  const link = { ...paper, url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing' }
  expect((await p.student('POST', 'resources', link)).data).toMatchObject({ state: 'live' })
  expect((await p.student('POST', 'resources', { ...link, url: 'drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUv' })).status).toBe(409)
  expect((await p.student('POST', 'resources', { ...link, url: 'javascript:alert(1)' })).status).toBe(400)
})
it('refuses files that aren’t what they claim, and keeps nothing of them', async () => {
  const p = await people()
  const start = async (b: Uint8Array, f: object = {}) => p.student('POST', 'resources', { ...paper, file: { sha: await hash(b), size: b.length, ...f } })
  const zip = new TextEncoder().encode('PK\x03\x04 not a pdf at all')
  expect((await p.upload(zip)).data.error).toMatch(/isn’t a PDF/)
  const a = await start(pdf('honest'))
  expect((await p.put(p.cookie)(a.data.id, pdf('sneaky'))).data.error).toMatch(/one piece/)
  const b = await start(pdf('mine'))
  expect((await p.put(p.otherCookie)(b.data.id, pdf('mine'))).status).toBe(404)
  expect((await start(pdf('x'), { size: 11e6 })).status).toBe(413)
  expect((await p.upload(pdf('mine'))).status).toBe(200) // an unfinished try doesn't block the next
  expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM resources').first()).n).toBe(1)
  for (const id of [a.data.id, b.data.id]) expect(await env.STORE.get(id)).toBeNull()
})
it('stops before the free storage runs out, and frees space a month after a removal', async () => {
  const p = await people()
  const { tidy } = await import('../server/resources' as string)
  env.FILE_LIMIT_MB = '0.00005'
  try {
    const r = await p.upload(pdf('fits'))
    const full = await p.upload(pdf('does not fit any more'))
    expect([full.status, full.data.error]).toEqual([507, expect.stringContaining('Storage is full')])
    expect((await p.student('POST', 'resources', { ...paper, url: 'site.com/a' })).status).toBe(200)
    expect((await p.prez('PUT', `resources/${r.data.id}/state`, { state: 'removed', version: 1 })).status).toBe(400)
    await p.prez('PUT', `resources/${r.data.id}/state`, { state: 'removed', reason: 'Wrong course', version: 1 })
    expect((await p.other('GET', 'resources?since=1')).data.resources).toContainEqual({ id: r.data.id, deleted: true })
    await tidy(env, now + 29 * DAY)
    expect((await p.prez('PUT', `resources/${r.data.id}/state`, { state: 'live', version: 2 })).status).toBe(400) // needs a reason
    expect((await p.prez('PUT', `resources/${r.data.id}/state`, { state: 'live', reason: 'It was right', version: 2 })).data.state).toBe('live')
    await p.prez('PUT', `resources/${r.data.id}/state`, { state: 'removed', reason: 'Wrong course', version: 3 })
    await tidy(env, now + 31 * DAY)
    expect(await env.STORE.get(r.data.id)).toBeNull()
    expect((await p.prez('PUT', `resources/${r.data.id}/state`, { state: 'live', reason: 'x', version: 4 })).status).toBe(410)
    expect((await p.upload(pdf('fits now'))).status).toBe(200)
  } finally { delete env.FILE_LIMIT_MB }
})
it('reps and presidents fix details, handle reports and stay within their courses', async () => {
  const p = await people()
  const from = (await actions()).length
  const { data: r } = await p.upload(pdf('a'))
  const { data: m } = await p.upload(pdf('b'), { courses: ['MATH F211'] })
  const state = (id: string, x: object, who = p.prez) => who('PUT', `resources/${id}/state`, x)
  expect((await state(m.id, { state: 'removed', reason: 'x', version: 1 })).status).toBe(403)
  expect((await state(r.id, { state: 'removed', reason: 'x', version: 1 }, p.student)).status).toBe(403)
  expect((await p.prez('PUT', `resources/${r.id}`, { ...paper, courses: ['MATH F211'], version: 1 })).status).toBe(403)
  expect((await p.prez('PUT', `resources/${r.id}`, { ...paper, exam: 'Compre', version: 1 })).data).toMatchObject({ exam: 'Compre', version: 2, state: 'live' })
  await p.other('POST', `resources/${r.id}/flags`, { reason: 'pages missing' })
  expect((await p.prez('GET', `resources/${r.id}/flags`)).data).toMatchObject([{ reason: 'pages missing' }])
  expect((await p.other('GET', `resources/${r.id}/flags`)).status).toBe(403)
  expect((await p.prez('GET', 'resources/handled')).data.reported).toHaveLength(1)
  expect((await state(r.id, { state: 'live', version: 1 })).status).toBe(409)
  await state(r.id, { state: 'live', version: 2 }) // it's fine
  expect((await p.prez('GET', 'resources/handled')).data.reported).toEqual([])
  await state(r.id, { state: 'removed', reason: 'Blurry', version: 3 })
  expect((await p.get(p.otherCookie)(r.id)).status).toBe(404)
  expect((await p.student('GET', 'resources/handled')).data.mine.find((x: any) => x.id === r.id)).toMatchObject({ state: 'removed', reason: 'Blurry' })
  // sending it again doesn't undo that
  expect((await p.upload(pdf('a'))).data.error).toMatch(/^This was taken down before: Blurry\. If that’s wrong, ask whoever looks after CS F363/)
  expect((await state(r.id, { state: 'live', reason: 'Readable after all', version: 4 })).data.state).toBe('live')
  expect((await actions()).slice(from)).toEqual(['prez resource.edit', 'prez resource.keep', 'prez resource.remove', 'prez resource.restore'])
  expect((await env.DB.prepare('SELECT detail FROM log ORDER BY id DESC LIMIT 1').first()).detail).toBe('Readable after all')
})
it('stops one person filling the storage, and lets them make room', async () => {
  const p = await people()
  const big = async (size: number, n: number, who = p.student) => who('POST', 'resources', { ...paper, file: { sha: await hash(pdf(String(n))), size } })
  const { data: r } = await p.upload(pdf('real'))
  await env.DB.prepare('UPDATE resources SET size = 95000000 WHERE id = ?').bind(r.id).run()
  expect((await big(6e6, 1)).data.error).toMatch(/^You’ve used 95\.0 MB of your 100\.0 MB/)
  expect((await big(6e6, 1, p.other)).status).toBe(200)
  await p.student('DELETE', `resources/${r.id}`)
  expect((await big(6e6, 2)).status).toBe(200)
})
it('publishes what was still waiting when approval ended', async () => {
  const p = await people()
  const { data: a } = await p.upload(pdf('live already'))
  const { data: b } = await p.upload(pdf('b')), { data: c } = await p.upload(pdf('c'))
  await env.DB.prepare("UPDATE resources SET state = 'waiting', seq = NULL WHERE id IN (?, ?)").bind(b.id, c.id).run()
  const { readFileSync } = await import('node:fs')
  for (const q of readFileSync('server/migrations/0014_open_uploads.sql', 'utf8').replace(/--.*$/gm, '').split(';')) if (q.trim()) await env.DB.prepare(q).run()
  const { resources, next } = (await p.other('GET', 'resources')).data
  expect(resources.map((x: any) => x.id).sort()).toEqual([a.id, b.id, c.id].sort())
  expect(next).toBe(3)
})
it('deleting an account keeps shared uploads, and erases ones that were taken down', async () => {
  const p = await people()
  const { data: a } = await p.upload(pdf('public')), { data: b } = await p.upload(pdf('bad'))
  await p.prez('PUT', `resources/${b.id}/state`, { state: 'removed', reason: 'Wrong', version: 1 })
  expect((await p.student('DELETE', 'account')).status).toBe(200)
  expect(await env.STORE.get(b.id)).toBeNull()
  expect((await p.other('GET', 'resources?since=2')).data.resources).toEqual([{ id: b.id, deleted: true }])
  expect((await p.get(p.otherCookie)(a.id)).status).toBe(200)
})

it('anyone can add seating plans, only signed-in people open them, and they go after the exam', async () => {
  const { prez, student } = await cast()
  const cookies = { a: (await signIn('student')).cookie, b: (await signIn('other')).cookie }
  const jpeg = (n: number) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, n, 1, 2, 3])
  const add = async (cookie: string, of: string, b: Uint8Array, name = 'LT1.jpg') => { const r = await send(`/api/seating?of=${encodeURIComponent(of)}&name=${encodeURIComponent(name)}`, { method: 'POST', headers: { cookie, origin: SITE }, body: b as BodyInit }); return { status: r.status, data: (await r.json()) as any } }
  const day = (d: number) => new Date(now + d * DAY).toISOString().slice(0, 10)
  const exam = `CSF303:Compre:${day(3)}`
  const one = await add(cookies.a, exam, jpeg(1))
  expect(one).toMatchObject({ status: 200, data: { name: 'LT1.jpg', type: 'image/jpeg', by: 'student', mine: true } })
  expect((await add(cookies.b, exam, jpeg(2))).status).toBe(200)
  expect((await add(cookies.b, exam, jpeg(1))).status).toBe(409) // the same photo
  expect((await add(cookies.a, exam, new TextEncoder().encode('<script>'))).status).toBe(400)
  for (const bad of ['CSF303:Quiz:x', 'nope', `CSF303:Compre:${day(-5)}`, `CSF303:Compre:${day(400)}`]) expect((await add(cookies.a, bad, jpeg(3))).status).toBeGreaterThanOrEqual(400)
  const list = async (who: typeof prez, of = exam) => (await who('GET', `seating?of=${encodeURIComponent(of)}`)).data
  expect((await list(student)).map((s: any) => [s.by, s.mine, s.reports]).sort()).toEqual([['Another student', false, undefined], ['student', true, undefined]])
  const id = one.data.id
  expect((await send(`/api/seating/${id}`)).status).toBe(401)
  const file = await send(`/api/seating/${id}`, { headers: { cookie: cookies.b } })
  expect(new Uint8Array(await file.arrayBuffer())).toEqual(jpeg(1))
  const other = as(cookies.b)
  expect((await other('DELETE', `seating/${id}`)).status).toBe(403)
  await other('POST', `seating/${id}/flags`, { reason: 'Last year’s' })
  expect((await other('GET', 'seating')).data).toEqual([])
  expect((await prez('GET', 'seating')).data).toMatchObject([{ id, course: 'CSF303', reports: ['Last year’s'] }])
  expect((await prez('DELETE', `seating/${id}`)).status).toBe(200)
  expect((await prez('GET', 'log')).data.log[0]).toMatchObject({ action: 'seating.remove', course: 'CSF303' })
  expect(await env.STORE.get(`seating/${id}`)).toBeNull()
  // A posted quiz takes them too, and moving it moves when they're deleted.
  const { data: post } = await prez('POST', 'posts', { ...quiz, date: day(2) })
  expect((await add(cookies.a, post.id, jpeg(4))).status).toBe(200)
  await prez('PUT', `posts/${post.id}`, { ...post, date: day(9) })
  const { tidySeating } = await import('../server/seating' as string)
  await tidySeating(env, now + 6 * DAY)
  expect([(await list(student)).length, (await list(student, post.id)).length]).toEqual([0, 1])
  await student('DELETE', 'account')
  expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM seating').first()).n).toBe(0)
})

it('only the owner sets days with no classes for everyone, and each change is logged', async () => {
  const { vanta, prez, student } = await cast()
  const mids = { name: 'Midsems', first: '2027-03-05', last: '2027-03-10' }
  for (const who of [prez, student]) expect((await who('POST', 'breaks', mids)).status).toBe(403)
  for (const bad of [{ ...mids, last: '2027-03-01' }, { ...mids, first: '2027-02-30' }, { ...mids, last: '2028-03-10' }, { ...mids, name: 5 }, { ...mids, name: 'x'.repeat(61) }]) expect((await vanta('POST', 'breaks', bad)).status).toBe(400)
  const { data: b } = await vanta('POST', 'breaks', mids)
  expect(b).toEqual({ ...mids, id: b.id, version: 1 })
  expect((await as('')('GET', 'breaks')).status).toBe(401)
  expect((await student('GET', 'breaks')).data).toEqual([b])
  for (const who of [prez, student]) {
    expect((await who('PUT', `breaks/${b.id}`, b)).status).toBe(403)
    expect((await who('DELETE', `breaks/${b.id}`, { version: 1 })).status).toBe(403)
  }
  const moved = await vanta('PUT', `breaks/${b.id}`, { ...b, first: '2027-03-06', last: '2027-03-11' })
  expect(moved.data).toEqual({ ...b, first: '2027-03-06', last: '2027-03-11', version: 2 })
  await vanta('PUT', `breaks/${b.id}`, moved.data) // nothing changed, so nothing to log
  expect((await vanta('PUT', `breaks/${b.id}`, b)).status).toBe(409)
  expect((await vanta('DELETE', `breaks/${b.id}`, { version: 1 })).status).toBe(409)
  expect((await vanta('DELETE', `breaks/${b.id}`, { version: 2 })).status).toBe(200)
  expect((await student('GET', 'breaks')).data).toEqual([])
  expect((await vanta('GET', 'log')).data.log.slice(0, 3).map((l: any) => [l.action, l.target, l.detail])).toEqual([
    ['break.remove', 'Midsems', '6 to 11 March'], ['break.edit', 'Midsems', '5 to 10 March → 6 to 11 March'], ['break.add', 'Midsems', '5 to 10 March']])
})
it('days with no classes reach the phone, follow changes, and go at sign-out', async () => {
  const { vanta } = await cast()
  const { cookie } = await signIn('student')
  vi.stubGlobal('fetch', (path: string, init: RequestInit) => send(path, { ...init, headers: { ...(init.headers as object), cookie, origin: SITE } }))
  const db = new CgDb('breaks')
  const { data: b } = await vanta('POST', 'breaks', { name: '', first: '2027-03-05', last: '2027-03-05' })
  await remote.sync(db)
  expect(await db.breaks.toArray()).toEqual([b])
  await vanta('DELETE', `breaks/${b.id}`, { version: 1 })
  const { data: c } = await vanta('POST', 'breaks', { name: 'Compres', first: '2027-05-01', last: '2027-05-15' })
  await remote.sync(db)
  expect(await db.breaks.toArray()).toEqual([c])
  await remote.signOut(db)
  expect(await db.breaks.count()).toBe(0)
})
it('marks a post as changed when its time or room moves, until it has been seen', async () => {
  const { vanta } = await cast()
  const { cookie } = await signIn('student')
  vi.stubGlobal('fetch', (path: string, init: RequestInit) => send(path, { ...init, headers: { ...(init.headers as object), cookie, origin: SITE } }))
  const db = new CgDb('changed')
  let post = (await vanta('POST', 'posts', quiz)).data
  const change = async (more: object) => { post = (await vanta('PUT', `posts/${post.id}`, { ...post, ...more })).data; await remote.sync(db); return (await db.shared.get(post.id))!.was }
  await remote.sync(db)
  expect((await db.shared.get(post.id))!.was).toBeUndefined()
  expect(await change({ note: 'Ch 5 too' })).toBeUndefined()
  expect(await change({ place: 'LT2' })).toMatchObject({ place: 'LT1', start: '16:00' })
  expect(await change({ start: '17:00' })).toMatchObject({ place: 'LT1', start: '16:00' }) // still what they last saw
  expect(await change({ place: 'LT1', start: '16:00' })).toBeUndefined()
})

it('forgets the name and mail of someone who leaves, unless what they posted still shows them', async () => {
  const { prez, student } = await cast()
  await prez('POST', 'posts', quiz)
  await student('DELETE', 'account'); await prez('DELETE', 'account')
  const { results } = await env.DB.prepare('SELECT id, email, name FROM users ORDER BY id').all()
  expect(results.filter((u: any) => u.id !== 'g-vanta')).toEqual([{ id: 'g-prez', email: `prez@${DOMAIN}`, name: 'prez' }, { id: 'g-student', email: 'g-student', name: '' }])
  const again = await user('student')
  expect((await again('GET', 'me')).data).toMatchObject({ name: 'student', email: `student@${DOMAIN}` })
})

it('says whether it can work, for an uptime checker', async () => {
  expect((await send('/api/health')).status).toBe(503) // no keys here
  const old = env
  env = { ...env, VAPID_PUBLIC_KEY: 'a', VAPID_PRIVATE_KEY: 'b', REVIEW_KEY: 'c' }
  expect(await (await send('/api/health')).json()).toEqual({ ok: true })
  env = old
})

it('lets in every domain on the list, and only those', async () => {
  const old = env
  env = { ...env, ALLOWED_DOMAIN: `${DOMAIN}, pilani.bits-pilani.ac.in` }
  const pilani = { hd: 'pilani.bits-pilani.ac.in', email: 'a@pilani.bits-pilani.ac.in' }
  expect((await signIn('a', pilani)).result).toBe('/?signin=ok')
  expect((await signIn('b')).result).toBe('/?signin=ok')
  for (const hd of ['hyderabad.bits-pilani.ac.in', 'bits-pilani.ac.in', '', undefined]) expect((await signIn('c', { hd })).result).toBe('/?signin=wrong-account')
  const vanta = await user('vanta')
  expect((await vanta('POST', 'roles', { email: pilani.email, role: 'president', value: 'CS' })).status).toBe(200)
  expect((await vanta('POST', 'roles', { email: 'x@hyderabad.bits-pilani.ac.in', role: 'president', value: 'EEE' })).status).toBe(400)
  env = old
})

it('keeps files in KV, moves to R2 once it is there, and still opens the old ones', async () => {
  const held = new Map<string, Uint8Array<ArrayBuffer>>()
  const r2 = { put: async (k: string, b: Uint8Array<ArrayBuffer>) => { held.set(k, b) }, get: async (k: string) => (held.has(k) ? { body: new Response(held.get(k)!).body } : null), delete: async (l: string[]) => { l.forEach((k) => held.delete(k)) } }
  const { deleteFiles, getFile, putFile, storageLimit } = await import('../server/files' as string)
  const text = async (e: any, k: string) => { const f = await getFile(e, k); return f && new Response(f).text() }
  const b = (s: string) => new TextEncoder().encode(s)
  await putFile(env, 'old', b('old'))
  const later = { ...env, FILES: r2 }
  await putFile(later, 'new', b('new'))
  expect([...held.keys()]).toEqual(['new'])
  expect([await text(later, 'old'), await text(later, 'new'), await text(later, 'none')]).toEqual(['old', 'new', null])
  expect([storageLimit(env), storageLimit(later)]).toEqual([950_000_000, 9_500_000_000])
  await deleteFiles(later, ['old', 'new'])
  expect([await text(later, 'old'), await text(later, 'new')]).toEqual([null, null])
})
