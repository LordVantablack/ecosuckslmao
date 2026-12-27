import { createDecipheriv, createECDH, createHmac, webcrypto } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { importJWK, jwtVerify } from 'jose'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import type { Eval } from '../src/core/evals'
import { migrate } from './helpers'

let mf: Awaited<ReturnType<typeof getPlatformProxy>>, env: any, N: any, W: any, P: any
let jobs: any[] = []
const MIN = 60000
const at = (s: string) => Date.parse(s + ':00+05:30')
let now = at('2027-02-10T12:00')
const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64url')
const raw = (s: string) => new Uint8Array(Buffer.from(s, 'base64url'))

const vapid = createECDH('prime256v1'); vapid.generateKeys()
const phone = createECDH('prime256v1'); phone.generateKeys()
const auth = new Uint8Array(16).fill(7)

beforeAll(async () => {
  N = await import('../server/notify' as string)
  W = await import('../server/webpush' as string)
  P = await import('../server/posts' as string)
  mf = await getPlatformProxy({ persist: false })
  const JOBS = { send: async (body: any, o: any) => void jobs.push({ ...body, delay: o?.delaySeconds }), sendBatch: async (l: any[]) => void jobs.push(...l.map((x) => x.body)) }
  env = { DB: (mf.env as any).DB, JOBS, SITE: 'https://cg.test', VAPID_PUBLIC_KEY: b64(vapid.getPublicKey()), VAPID_PRIVATE_KEY: b64(vapid.getPrivateKey()) }
  await migrate(env.DB)
})
afterAll(() => mf.dispose())
beforeEach(async () => {
  jobs = []
  now = at('2027-02-10T12:00')
  for (const t of ['schemes', 'reminded', 'device_courses', 'devices', 'flags', 'post_history', 'posts', 'sessions', 'users']) await env.DB.prepare(`DELETE FROM ${t}`).run()
  await env.DB.prepare("INSERT INTO users VALUES ('u', 'u@x', 'Prez', 0)").run()
  await env.DB.prepare("INSERT INTO sessions VALUES ('s', 'u', 0)").run()
})

const user = { id: 'u', email: 'u@x', name: 'Prez', admin: true, roles: [] }
const quiz = { kind: 'Quiz', code: 'CS F213', title: 'Quiz 2', date: '2027-02-14', start: '16:00', end: '17:00', place: 'LT1', note: '', link: '', seatLink: '', alerts: [] }
const device = (n: number, courses = ['CS F213'], alerts = [1440, 60], endpoint = `https://fcm.googleapis.com/fcm/send/${n}`) =>
  N.saveDevice(env, user, 's', { sub: { endpoint, keys: { p256dh: b64(phone.getPublicKey()), auth: b64(auth) } }, courses, alerts }, now)

/** Runs every waiting job, and returns what each phone was shown. */
async function deliver(status = (_: string) => 201) {
  const seen: { to: string; title: string; body: string }[] = []
  const post = async (url: string, init: any) => {
    const s = status(url)
    if (s === 201) seen.push({ to: url.split('/').at(-1)!, ...JSON.parse(open(init.body)) })
    return new Response(null, { status: s })
  }
  for (const j of jobs.splice(0)) { await N.run(env, j, now, post) }
  for (const j of jobs.splice(0)) await N.run(env, j, now, post)
  // Phones are messaged at the same time, so they can finish in any order.
  return seen.map(({ to, title, body }) => ({ to, title, body })).sort((a, b) => a.to.localeCompare(b.to))
}
/** What a phone does to read a message, written separately from the server's code. */
function open(body: Uint8Array) {
  const [salt, theirs, sealed] = [body.slice(0, 16), body.slice(21, 86), body.slice(86)]
  const mac = (k: any, ...d: any[]) => { const h = createHmac('sha256', k); d.forEach((x) => h.update(x)); return h.digest() }
  const secret = mac(mac(auth, phone.computeSecret(theirs)), 'WebPush: info\0', phone.getPublicKey(), theirs, Buffer.from([1]))
  const prk = mac(salt, secret)
  const d = createDecipheriv('aes-128-gcm', mac(prk, 'Content-Encoding: aes128gcm\0\x01').subarray(0, 16), mac(prk, 'Content-Encoding: nonce\0\x01').subarray(0, 12))
  d.setAuthTag(sealed.slice(-16))
  const out = Buffer.concat([d.update(sealed.slice(0, -16)), d.final()])
  expect(out.at(-1)).toBe(2)
  return out.subarray(0, -1).toString()
}

it('encrypts exactly like the example in the web push standard (RFC 8291)', async () => {
  const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'
  const jwk = { kty: 'EC', crv: 'P-256', x: b64(raw(pub).slice(1, 33)), y: b64(raw(pub).slice(33)) }
  const ec = { name: 'ECDH', namedCurve: 'P-256' }
  const pair = {
    publicKey: await webcrypto.subtle.importKey('jwk', jwk, ec, true, []),
    privateKey: await webcrypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, ec, true, ['deriveBits']),
  }
  const to = { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }
  expect(b64(await W.encrypt('When I grow up, I want to be a watermelon', to, { salt: raw('DGv6ra1nlYgDCS1FRnbzlw'), pair })))
    .toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN')
})
it('signs so push services know it’s us', async () => {
  const p = raw(env.VAPID_PUBLIC_KEY)
  const [, jwt] = /^vapid t=(.+), k=/.exec(await W.signer(env, Date.now())('https://web.push.apple.com/abc'))!
  const key = await importJWK({ kty: 'EC', crv: 'P-256', x: b64(p.slice(1, 33)), y: b64(p.slice(33)) }, 'ES256')
  expect((await jwtVerify(jwt!, key)).payload).toMatchObject({ aud: 'https://web.push.apple.com', sub: 'https://cg.test' })
})
it('only ever calls real push services', async () => {
  for (const bad of ['http://fcm.googleapis.com/x', 'https://evil.test/x', 'https://fcm.googleapis.com.evil.test/x', 'https://fcm.googleapis.com:8443/x', 'https://evilpush.apple.com/x', 'https://127.0.0.1/x'])
    await expect(device(1, [], [], bad)).rejects.toMatchObject({ status: 400 })
  await device(1, [], [], 'https://web.push.apple.com/abc')
})

it('tells people taking the course about a new eval, and nobody else', async () => {
  await device(1); await device(2, ['MATH F211'])
  await P.addPost(env, user, quiz, now)
  expect(jobs[0].delay).toBe(120)
  expect(await deliver()).toEqual([{ to: '1', title: 'New: CS F213 Quiz 2', body: 'Sun, 14 Feb, 4:00 PM to 5:00 PM, LT1' }])
})
it('says what moved, and stays quiet about a reworded note', async () => {
  await device(1)
  const p = await P.addPost(env, user, quiz, now)
  await deliver()
  const q = await P.editPost(env, user, p.id, { ...p, note: 'Ch 1' }, now)
  expect(await deliver()).toEqual([])
  const r = await P.editPost(env, user, p.id, { ...q, place: 'LT2', seatLink: 'https://a.com/s' }, now)
  expect(await deliver()).toEqual([{ to: '1', title: 'CS F213 Quiz 2 changed', body: 'Now in LT2, not LT1. The seating plan is up.' }])
  await P.removePost(env, user, p.id, r.version, now)
  expect(await deliver()).toEqual([{ to: '1', title: 'CS F213 Quiz 2 removed', body: 'It was on Sun, 14 Feb, 4:00 PM to 5:00 PM, LT2.' }])
})
it('a typo fixed within two minutes means one notification, and a post removed that fast means none', async () => {
  await device(1)
  const p = await P.addPost(env, user, { ...quiz, place: 'LT11' }, now)
  await P.editPost(env, user, p.id, { ...p, place: 'LT1' }, now)
  expect((await deliver()).map((x) => x.body)).toEqual(['Sun, 14 Feb, 4:00 PM to 5:00 PM, LT1'])
  const q = await P.addPost(env, user, { ...quiz, title: 'Quiz 3' }, now)
  await P.removePost(env, user, q.id, 1, now)
  expect(await deliver()).toEqual([])
})
it('says nothing about evals that are already over', async () => {
  await device(1)
  await P.addPost(env, user, { ...quiz, date: '2027-02-09' }, now)
  expect(await deliver()).toEqual([])
})

it('announces a class average once, and again only if it changes', async () => {
  await device(1); await device(2, ['MATH F211'])
  const S = await import('../server/schemes' as string)
  const scheme = (average: number | null, version: number) => ({ version, parts: [{ id: 'm', kind: 'Midsem', name: 'Midsem', weight: 100, best: 1, items: [{ id: 'm1', name: 'Midsem', out: 60, got: null, guess: false, average }] }] })
  await S.saveScheme(env, user, 'CS F213', scheme(null, 0), now)
  expect(await deliver()).toEqual([])
  await S.saveScheme(env, user, 'CS F213', scheme(31, 1), now)
  expect(await deliver()).toEqual([{ to: '1', title: 'CS F213 class average', body: 'Midsem: 31 out of 60' }])
  await S.saveScheme(env, user, 'CS F213', scheme(31, 2), now)
  expect(await deliver()).toEqual([])
  await S.saveScheme(env, user, 'CS F213', scheme(32.5, 3), now)
  expect(await deliver()).toHaveLength(1)
})

const tick = async (s: string, exams: any[] = []) => { now = at(s); await N.remind(env, now, exams); return deliver() }
it('reminds each phone at the times it chose, once', async () => {
  await device(1); await device(2, ['CS F213'], [60])
  await P.addPost(env, user, quiz, now)
  await deliver()
  expect(await tick('2027-02-13T15:55')).toEqual([])
  expect(await tick('2027-02-13T16:00')).toEqual([{ to: '1', title: 'CS F213 Quiz 2', body: 'Tomorrow, 4:00 PM to 5:00 PM, LT1' }])
  expect(await tick('2027-02-13T16:05')).toEqual([])
  expect((await tick('2027-02-14T15:02')).map((x) => [x.to, x.body])).toEqual([['1', 'In 1 hour, 4:00 PM to 5:00 PM, LT1'], ['2', 'In 1 hour, 4:00 PM to 5:00 PM, LT1']])
})
it('a moved quiz reminds at its new time, not the old one', async () => {
  await device(1)
  const p = await P.addPost(env, user, quiz, now)
  await P.editPost(env, user, p.id, { ...p, date: '2027-02-15' }, now)
  await deliver()
  expect(await tick('2027-02-13T16:00')).toEqual([])
  expect(await tick('2027-02-14T16:00')).toHaveLength(1)
})
it('with no time announced, reminds at 8 PM the evening before', async () => {
  await device(1, ['CS F213'], [60])
  await P.addPost(env, user, { ...quiz, start: '', end: '' }, now)
  await deliver()
  expect((await tick('2027-02-13T20:00')).map((x) => x.body)).toEqual(['Tomorrow, LT1'])
})
it('reminds about timetable exams too, unless a post has replaced them', async () => {
  await device(1)
  const exam = 'CSF213:Midsem:2027-02-14'
  const list = [{ course: 'CSF213', e: { ...quiz, id: exam, exam, kind: 'Midsem', title: '', place: '' } as Eval }]
  expect((await tick('2027-02-13T16:00', list)).map((x) => x.title)).toEqual(['CS F213 midsem'])
  await P.addPost(env, user, { ...quiz, kind: 'Midsem', exam, date: '2027-03-14' }, now)
  await deliver()
  expect(await tick('2027-02-14T15:00', list)).toEqual([])
})

it('reminds people about what they added themselves, on their own phones, at the times they chose', async () => {
  await device(1)
  const { saveItems } = await import('../server/account' as string)
  const own = (id: string, x: object) => ({ kind: 'eval', id, body: { kind: 'Reminder', code: '', title: id, date: '2027-02-14', start: '', end: '', place: '', note: '', link: '', seatLink: '', alerts: [0], ...x } })
  await saveItems(env, user, { items: [
    own('SOP', {}), own('Record', { start: '15:00', alerts: [0, 60] }), own('Done', { done: true }), own('Draft', { alerts: [1440, 60] }),
    own('Mine', { kind: 'Quiz', code: 'CS F213', exam: 'CSF213:Midsem:2027-02-14' }), own('Later', { date: '2027-03-14' }) ] }, now)
  await env.DB.prepare("INSERT INTO users VALUES ('v', 'v@x', 'Other', 0)").run()
  await env.DB.prepare("INSERT INTO sessions VALUES ('s2', 'v', 0)").run()
  await env.DB.prepare("INSERT INTO devices (endpoint, p256dh, auth, session, user_id, alerts, seen_at) VALUES ('https://fcm.googleapis.com/9', 'x', 'y', 's2', 'v', '[]', 0)").run()
  const said = async (t: string) => (await tick(t)).map((x) => [x.to, x.title, x.body])
  expect(await said('2027-02-13T20:01')).toEqual([['1', 'Draft', 'Tomorrow']])
  expect(await said('2027-02-13T20:05')).toEqual([])
  expect(await said('2027-02-14T08:00')).toEqual([['1', 'SOP', 'Today']])
  expect(await said('2027-02-14T14:00')).toEqual([['1', 'Record', 'In 1 hour, 3:00 PM']])
  expect(await said('2027-02-14T15:00')).toEqual([['1', 'Record', 'Now, 3:00 PM']])
})

it('splits a big class so each run stays within the free plan', async () => {
  for (let i = 0; i < 100; i++) await env.DB.batch([
    env.DB.prepare("INSERT INTO devices (id, endpoint, p256dh, auth, session, user_id, alerts, seen_at) VALUES (?, ?, 'x', 'y', 's', 'u', '[60]', 0)").bind(i + 1, `https://fcm.googleapis.com/${i}`),
    env.DB.prepare("INSERT INTO device_courses VALUES ('CSF213', ?)").bind(i + 1)])
  await P.addPost(env, user, quiz, now)
  await N.run(env, jobs.shift(), now)
  expect(jobs.map((j) => j.devices.length)).toEqual([15, 15, 15, 15, 15, 15, 10])
})
it('forgets phones that are gone, and retries ones that were busy', async () => {
  await device(1); await device(2); await device(3)
  await P.addPost(env, user, quiz, now)
  const seen = await deliver((u) => (u.endsWith('1') ? 410 : u.endsWith('2') ? 503 : 201))
  expect(seen.map((x) => x.to)).toEqual(['3'])
  expect((await env.DB.prepare('SELECT endpoint FROM devices ORDER BY endpoint').all()).results).toHaveLength(2)
  expect(jobs).toMatchObject([{ do: 'send', tries: 1, delay: 30 }])
  expect((await deliver()).map((x) => x.to)).toEqual(['2'])
})
it('signing out stops that phone’s notifications', async () => {
  await device(1)
  await env.DB.prepare("DELETE FROM sessions WHERE hash = 's'").run()
  for (const t of ['devices', 'device_courses']) expect(await env.DB.prepare(`SELECT * FROM ${t}`).first()).toBeNull()
})
it('keeps the 10 most recently used phones, and new courses replace old ones', async () => {
  for (let i = 0; i < 12; i++) { now += MIN; await device(i) }
  expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM devices').first()).n).toBe(10)
  await device(11, ['MATH F211'])
  expect((await env.DB.prepare("SELECT course FROM device_courses c JOIN devices d ON d.id = c.device WHERE d.endpoint LIKE '%/11'").all()).results).toEqual([{ course: 'MATHF211' }])
})

it('the phone shows every message, even a broken one, and opens the right eval', async () => {
  const on: Record<string, (e: any) => void> = {}
  const shown: any[] = [], opened: string[] = []
  runInNewContext(readFileSync('public/push-sw.js', 'utf8'), { URL, self: {
    addEventListener: (t: string, f: any) => (on[t] = f), location: { origin: 'https://cg.test' },
    registration: { showNotification: async (title: string, o: any) => void shown.push({ title, ...o }) },
    clients: { matchAll: async () => [], openWindow: async (u: string) => void opened.push(u) },
  } })
  const waits: Promise<unknown>[] = []
  const waitUntil = (p: Promise<unknown>) => void waits.push(p)
  on.push!({ waitUntil, data: { json: () => ({ title: 'Hi', body: 'x', tag: 't', url: '/?eval=1' }) } })
  on.push!({ waitUntil, data: null })
  on.notificationclick!({ waitUntil, notification: { close() {}, data: { url: '/?eval=1' } } })
  await Promise.all(waits)
  expect(shown.map((x) => x.title)).toEqual(['Hi', 'ecosuckslmao'])
  expect(opened).toEqual(['https://cg.test/?eval=1'])
})
