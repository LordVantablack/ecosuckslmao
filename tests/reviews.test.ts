import 'fake-indexeddb/auto'
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import { cleanReview, recentTerms, summary, termName } from '../src/core/reviews'
import { makeBackup } from '../src/data/backup'
import { CgDb } from '../src/data/db'
import { fetchPasses, passId, proof, readPasses } from '../src/data/passes'
import * as remote from '../src/data/remote'
import { migrate } from './helpers'

const SITE = 'https://cg.test'
const DOMAIN = 'goa.bits-pilani.ac.in'
const now = Date.UTC(2027, 0, 10)
let mf: Awaited<ReturnType<typeof getPlatformProxy>>, env: any, handle: any, google: CryptoKey, keys: any, n = 0
beforeAll(async () => {
  ;({ handle } = await import('../server/index' as string))
  const pair = await generateKeyPair('RS256')
  google = pair.privateKey
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), alg: 'RS256' }] })
  mf = await getPlatformProxy({ persist: false })
  env = { DB: (mf.env as any).DB, GOOGLE_CLIENT_ID: 'client', ALLOWED_DOMAIN: DOMAIN, ADMIN_EMAILS: `vanta@${DOMAIN}`, REVIEW_KEY: 'ab'.repeat(32) }
  await migrate(env.DB)
})
beforeEach(async () => { for (const t of ['review_reports', 'review_named', 'reviews', 'review_passes', 'roles', 'sessions', 'users']) await env.DB.prepare(`DELETE FROM ${t}`).run() })
afterEach(() => vi.unstubAllGlobals())
afterAll(() => mf.dispose())

const send = (path: string, init: RequestInit): Promise<Response> => handle(new Request(SITE + path, init), env, keys, now)
const jar = (r: Response, name: string) => r.headers.getSetCookie().find((c) => c.startsWith(name))!.split(';')[0]!

/** A signed-in phone. `calls` is everything it sent, and whether the sign-in cookie went with it. */
async function phone(who: string) {
  const start = await send('/api/auth/start', {})
  const to = new URL(start.headers.get('location')!).searchParams
  const id_token = await new SignJWT({ email: `${who}@${DOMAIN}`, email_verified: true, hd: DOMAIN, name: who, nonce: to.get('nonce') })
    .setProtectedHeader({ alg: 'RS256' }).setSubject(`g-${who}`).setIssuer('https://accounts.google.com').setAudience('client').setExpirationTime(now / 1000 + 3600).sign(google)
  const r = await send('/api/auth/callback', { method: 'POST', headers: { cookie: jar(start, '__Host-cg_flow') }, body: new URLSearchParams({ state: to.get('state')!, id_token }) })
  const cookie = jar(r, '__Host-cg_session')
  const calls: { path: string; body: string; signed: boolean }[] = []
  const db = new CgDb(`phone${n++}`)
  const email = `${who}@${DOMAIN}`
  const use = () => vi.stubGlobal('fetch', (path: string, init: RequestInit) => {
    const signed = init.credentials !== 'omit' // what a browser does for the app's own address
    calls.push({ path, body: String(init.body ?? ''), signed })
    return send(path, { method: init.method, body: init.body, headers: { origin: SITE, ...(signed && { cookie }) } })
  })
  return {
    db, email, calls,
    do: <T>(run: () => Promise<T>) => { use(); return run() },
    get: (...codes: string[]) => { use(); return fetchPasses(db, email, codes) },
    proof: async (course: string) => proof((await db.passes.get(passId(email, course)))!),
  }
}
const review = { course: 'CSF213', stars: 4, again: true, grading: 3, workload: 0, teaching: 5, prof: 'Some Prof', term: '2026-1', text: 'Start the labs early.' }
async function president() {
  const p = await phone('prez')
  await env.DB.prepare("INSERT INTO roles VALUES (?, 'president', 'CS', 'x', 0)").bind(p.email).run()
  return p
}

it('checks reviews the same way everywhere', () => {
  expect(cleanReview({ ...review, course: 'cs f213', extra: 1, grade: 'A' })).toEqual(review)
  for (const bad of [{ stars: 0 }, { stars: 4.5 }, { again: null }, { course: 'nope' }, { text: 'x'.repeat(601) }, { prof: 'x'.repeat(61) }, { term: '2-1' }, { teaching: 6 }, { grading: '3' }]) expect(cleanReview({ ...review, ...bad })).toBeNull()
  expect(summary([review, { ...review, stars: 1, again: false, teaching: 2 }])).toEqual({ count: 2, stars: '2.5', again: 50, means: { grading: '3.0', workload: '', teaching: '3.5' } })
  expect(recentTerms('2026-2').slice(0, 5)).toEqual(['2026-2', '2026-1', '2025-S', '2025-2', '2025-1'])
  expect(termName('2025-S')).toBe('2025-26, summer term')
})

it('appears only after approval, and an edit has to be approved again', async () => {
  const [a, reader, prez] = [await phone('a'), await phone('reader'), await president()]
  await a.get('CS F213')
  const pf = await a.proof('CSF213')
  const seen = () => reader.do(() => remote.reviewsOf('CSF213')).then((r) => r.reviews.map((x) => x.text))
  const queue = () => prez.do(remote.reviewQueue)
  await a.do(() => remote.writeReview(pf, review))
  expect(await seen()).toEqual([])
  const [old] = await queue()
  await a.do(() => remote.writeReview(pf, { ...review, text: 'Swapped after you looked' }))
  await expect(prez.do(() => remote.decide(old!, 'approve'))).rejects.toMatchObject({ status: 409 })
  await prez.do(async () => remote.decide((await queue())[0]!, 'approve'))
  expect(await seen()).toEqual(['Swapped after you looked'])
  await a.do(() => remote.writeReview(pf, review))
  expect(await seen()).toEqual([])
  expect((await a.do(() => remote.myReview(pf))).review).toMatchObject({ state: 'waiting', text: review.text })
  await a.do(() => remote.removeReview(pf))
  expect(await queue()).toEqual([])
})

it('gives one review per person per course, even from a second device', async () => {
  const [a, laptop, b] = [await phone('a'), await phone('a'), await phone('b')]
  await a.get('CS F213', 'cs f213', 'MATH F211')
  await laptop.get('CSF213')
  expect(await laptop.db.passes.get(passId(laptop.email, 'CSF213'))).toMatchObject({ pass: '', elsewhere: true })
  const [cs, math] = [await a.proof('CSF213'), await a.proof('MATHF211')]
  await a.do(() => remote.writeReview(cs, review))
  await a.do(() => remote.writeReview(cs, { ...review, stars: 1 }))
  expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM reviews').first()).n).toBe(1)
  // A pass for one course is no use for another, and one that's made up is no use at all.
  for (const p of [{ ...math, course: 'CSF213' }, { ...cs, secret: math.secret }, { ...cs, pass: '0'.repeat(128) }]) await expect(a.do(() => remote.writeReview(p, review))).rejects.toMatchObject({ status: 403 })
  await b.get('CSF213')
  const other = await b.proof('CSF213')
  await b.do(() => remote.writeReview(other, review))
  expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM reviews').first()).n).toBe(2)
})

it('a lost reply doesn’t use up someone’s pass, and a backup carries it', async () => {
  const a = await phone('a')
  await a.do(async () => {
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async (...x: Parameters<typeof fetch>) => { await real(...x); throw new TypeError('offline') })
    await expect(fetchPasses(a.db, a.email, ['CSF213'])).rejects.toMatchObject({ status: 0 })
  })
  await a.get('CSF213')
  const pf = await a.proof('CSF213')
  await a.do(() => remote.writeReview(pf, review))
  const text = makeBackup([], [], undefined, await a.db.passes.toArray())
  const [back] = readPasses(text)
  expect((await a.do(() => remote.myReview(proof(back!)))).review).toMatchObject({ text: review.text })
  expect(readPasses('{"passes":[{"id":"x:CSF213","course":"CSF213","secret":"zz","pass":""}]}')).toEqual([])
})

it('nothing sent with a review, or kept about it, says who wrote it', async () => {
  const [a, b, prez] = [await phone('a'), await phone('b'), await president()]
  await a.get('CSF213', 'CSF211'); await b.get('CSF213')
  const pf = await a.proof('CSF213')
  const before = (await env.DB.prepare('SELECT COALESCE(MAX(id), 0) AS n FROM log').first()).n // it can't be cleared
  const asked = JSON.parse(a.calls.find((c) => c.path.endsWith('passes'))!.body).passes as { blinded: string }[]
  await a.do(() => remote.writeReview(pf, review))
  await a.do(() => remote.myReview(pf))
  // Written, checked and deleted without the cookie, and never in the same request as another course.
  const unsigned = a.calls.filter((c) => !c.signed)
  expect(unsigned.map((c) => c.path)).toEqual(['/api/reviews/write', '/api/reviews/mine'])
  expect(unsigned.map((c) => c.body).join()).not.toMatch(/g-a|bits-pilani|CSF211/)
  // Nothing the server saw when it gave the passes turns up in the review, and its key can't find it either.
  const row = await env.DB.prepare('SELECT * FROM reviews').first()
  for (const p of asked) expect(JSON.stringify([row, unsigned])).not.toContain(p.blinded)
  expect(Object.keys(row).sort()).toEqual(['author', 'body', 'course', 'id', 'pass', 'state', 'version', 'why'])
  expect(row.author).toBeNull()
  expect(JSON.stringify(row)).not.toMatch(/g-a|bits-pilani/)
  // The log names the moderator only.
  await prez.do(async () => remote.decide((await remote.reviewQueue())[0]!, 'approve'))
  const log = (await env.DB.prepare('SELECT * FROM log WHERE id > ?').bind(before).all()).results
  expect(log).toMatchObject([{ email: prez.email, action: 'review.approve', course: 'CSF213' }])
  expect(JSON.stringify(log)).not.toContain(a.email)
})

it('goes to the course’s own president, or any president if it has none or is first year', async () => {
  const [a, vanta, prez, eee, rep] = [await phone('a'), await phone('vanta'), await president(), await phone('eee'), await phone('rep')]
  const role = (p: typeof a, r: string, v: string) => env.DB.prepare('INSERT INTO roles VALUES (?, ?, ?, ?, 0)').bind(p.email, r, v, 'x').run()
  await role(eee, 'president', 'EEE'); await role(rep, 'rep2', 'CS'); await role(a, 'course', 'HSSF222')
  const courses = ['CSF111', 'CSF213', 'EEEF211', 'HSSF222', 'MATHF111']
  await a.get(...courses)
  for (const course of courses) { const pf = await a.proof(course); await a.do(() => remote.writeReview(pf, { ...review, course })) }
  const sees = async (p: typeof a) => (await p.do(remote.reviewQueue)).map((r) => r.course)
  expect(await sees(vanta)).toEqual(courses)
  expect(await sees(prez)).toEqual(['CSF111', 'CSF213', 'HSSF222', 'MATHF111'])
  expect(await sees(eee)).toEqual(['CSF111', 'EEEF211', 'HSSF222', 'MATHF111'])
  expect([await sees(rep), await sees(a)]).toEqual([[], []])
  const all = await vanta.do(remote.reviewQueue)
  const pick = (c: string) => all.find((r) => r.course === c)!
  for (const [p, c] of [[eee, 'CSF213'], [prez, 'EEEF211'], [rep, 'CSF213'], [a, 'HSSF222']] as const) await expect(p.do(() => remote.decide(pick(c), 'approve'))).rejects.toMatchObject({ status: 403 })
  await eee.do(() => remote.decide(pick('HSSF222'), 'approve'))
  await vanta.do(() => remote.decide(pick('EEEF211'), 'approve'))
})

it('a named review shows the account’s own name, and can never go back to anonymous', async () => {
  const [a, b, prez] = [await phone('a'), await phone('b'), await president()]
  await a.get('CSF213'); await b.get('CSF213')
  const [pf, other] = [await a.proof('CSF213'), await b.proof('CSF213')]
  const before = (await env.DB.prepare('SELECT COALESCE(MAX(id), 0) AS n FROM log').first()).n
  await a.do(() => remote.writeReview(pf, review))
  // Naming it later keeps it to one review, and nothing typed can change the name.
  const r = await a.do(() => remote.writeNamed(pf, { ...review, by: { name: 'Someone Else', id: 'f1' }, name: 'x' } as any))
  expect(r).toMatchObject({ named: true, review: { by: { name: 'a', id: 'a' }, state: 'waiting' } })
  expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM reviews').first()).n).toBe(1)
  await prez.do(async () => remote.decide((await remote.reviewQueue())[0]!, 'approve'))
  expect((await b.do(() => remote.reviewsOf('CSF213'))).reviews).toMatchObject([{ by: { name: 'a', id: 'a' } }])
  const log = (await env.DB.prepare('SELECT * FROM log WHERE id > ?').bind(before).all()).results
  expect(log).toHaveLength(1)
  expect(JSON.stringify(log)).not.toContain(a.email)
  // Not by editing, and not by deleting it first.
  await expect(a.do(() => remote.writeReview(pf, review))).rejects.toMatchObject({ status: 409 })
  await a.do(() => remote.removeReview(pf))
  await expect(a.do(() => remote.writeReview(pf, review))).rejects.toMatchObject({ status: 409 })
  expect(await a.do(() => remote.myReview(pf))).toEqual({ review: null, named: true })
  await a.do(() => remote.writeNamed(pf, review))
  // Nobody can put their name on someone else's named review, or have two.
  await expect(b.do(() => remote.writeNamed(pf, review))).rejects.toMatchObject({ status: 409 })
  await expect(a.do(() => remote.writeNamed(other, review))).rejects.toMatchObject({ status: 409 })
  expect((await b.do(() => remote.myReview(other))).named).toBe(false)
})

it('deleting an account takes its named reviews and leaves anonymous ones', async () => {
  const a = await phone('a')
  await a.get('CSF213', 'MATHF211')
  const [cs, math] = [await a.proof('CSF213'), await a.proof('MATHF211')]
  await a.do(() => remote.writeNamed(cs, review))
  await a.do(() => remote.writeReview(math, { ...review, course: 'MATHF211' }))
  await a.do(() => remote.call('DELETE', 'account'))
  expect((await env.DB.prepare('SELECT course FROM reviews').all()).results).toEqual([{ course: 'MATHF211' }])
  await expect(a.do(() => remote.writeReview(cs, review))).rejects.toMatchObject({ status: 409 })
})

it('reports reach the president, who can keep or hide the review', async () => {
  const [a, b, prez] = [await phone('a'), await phone('b'), await president()]
  await a.get('CSF213')
  const pf = await a.proof('CSF213')
  await a.do(() => remote.writeReview(pf, review))
  const first = async () => (await prez.do(remote.reviewQueue))[0]!
  await prez.do(async () => remote.decide(await first(), 'approve'))
  const id = (await b.do(() => remote.reviewsOf('CSF213'))).reviews[0]!.id
  await b.do(() => remote.reportReview(id, 'Rude'))
  await b.do(() => remote.reportReview(id, 'Names a student'))
  expect((await first()).reports).toEqual(['Names a student'])
  await prez.do(async () => remote.decide(await first(), 'keep'))
  expect(await prez.do(remote.reviewQueue)).toEqual([])
  await b.do(() => remote.reportReview(id, 'Names a student'))
  await expect(prez.do(async () => remote.decide(await first(), 'hide'))).rejects.toMatchObject({ status: 400 })
  await prez.do(async () => remote.decide(await first(), 'hide', 'Names a student'))
  expect((await b.do(() => remote.reviewsOf('CSF213'))).reviews).toEqual([])
  expect((await a.do(() => remote.myReview(pf))).review).toMatchObject({ state: 'turned-down', why: 'Names a student' })
})

it('warns when few people have the course', async () => {
  const l: Awaited<ReturnType<typeof phone>>[] = []
  for (const w of 'abcde') l.push(await phone(w))
  for (const p of l.slice(0, 4)) await p.get('CSF213')
  const few = () => l[0]!.do(() => remote.reviewsOf('CSF213')).then((r) => r.few)
  expect(await few()).toBe(true)
  await l[4]!.get('CSF213')
  expect(await few()).toBe(false)
})

it('gives each course a count, and an average only once there are enough reviews', async () => {
  const p = await phone('reader')
  const add = (course: string, stars: number, state: string, i: number) => env.DB.prepare('INSERT INTO reviews (id, course, pass, version, body, state) VALUES (?, ?, ?, 1, ?, ?)').bind(crypto.randomUUID(), course, `${course}${i}`, JSON.stringify({ stars, again: true }), state).run()
  for (const [i, s] of [5, 4, 4, 3, 5].entries()) await add('CSF213', s, 'shown', i)
  await add('CSF213', 1, 'waiting', 9)
  for (const i of [0, 1, 2, 3]) await add('CSF211', 1, 'shown', i)
  expect(await p.do(remote.ratings)).toEqual({ CSF213: { count: 5, stars: '4.2' }, CSF211: { count: 4, stars: '' } })
})

it('shows professors’ mails and rooms only to someone signed in', async () => {
  await env.DB.prepare("INSERT INTO professors VALUES ('A Person', 'a-person', 'aperson', NULL), ('B Person', 'b-person', 'bperson', 'Z-1')").run()
  expect((await send('/api/professors', {})).status).toBe(401)
  const p = await phone('reader')
  expect(await p.do(remote.professorList)).toEqual({ 'A Person': { page: 'a-person', mail: 'aperson' }, 'B Person': { page: 'b-person', mail: 'bperson', room: 'Z-1' } })
})
