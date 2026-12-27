// A campus-sized load on the real server code and a real D1 database, to see how close a normal day gets to Cloudflare's free limits.
// Run it with: npm run load. It uses a throwaway database, so nothing you have is touched.
import { randomBytes, randomUUID } from 'node:crypto'
import { ristretto255_oprf } from '@noble/curves/ed25519.js'
import { getPlatformProxy } from 'wrangler'
import { cleanTerms, pdfProblem } from '../../src/core/resources'
import data from '../../src/data/timetable.json'
import { sha } from '../../server/http'
import { handle } from '../../server/index'
import { ownTimes, remind, run } from '../../server/notify'
import { PASSES_AT_ONCE } from '../../server/reviews'
import { tidy } from '../../server/resources'
import { tidySeating } from '../../server/seating'
import { migrate } from '../../tests/helpers'

const STUDENTS = Number(process.env.STUDENTS ?? 2500)
/** How often a student opens the app, or comes back to it after 10 minutes, on a busy day. */
const OPENS = 4
const SITE = 'https://cg.test', now = Date.UTC(2027, 1, 24, 6, 30), DAY = 86400000
const hex = (n: number) => randomBytes(n).toString('hex')
const codes = Object.keys((data as any).courses).map((c) => c.replace(/\s/g, ''))
const pick = <T>(l: T[], i: number) => l[i % l.length]!
const date = (days: number) => new Date(now + days * DAY).toISOString().slice(0, 10)

const mf = await getPlatformProxy({ persist: false })
const DB = (mf.env as any).DB
await migrate(DB)

// --- counting -----------------------------------------------------------------
let read = 0, written = 0
const count = (r: any) => { read += r.meta.rows_read; written += r.meta.rows_written; return r }
const wrap = (s: any): any => ({
  raw: s, bind: (...v: unknown[]) => wrap(s.bind(...v)), run: async () => count(await s.run()), all: async () => count(await s.all()),
  first: async (col?: string) => { const row = count(await s.all()).results[0]; return row === undefined ? null : col ? row[col] : row },
})
const jobs: any[] = []
const env: any = {
  DB: { prepare: (q: string) => wrap(DB.prepare(q)), batch: async (l: any[]) => (await DB.batch(l.map((x) => x.raw))).map(count) },
  FILES: (mf.env as any).FILES, JOBS: { send: async (j: any) => { jobs.push(j) }, sendBatch: async (l: any[]) => { jobs.push(...l.map((x) => x.body)) } },
  ALLOWED_DOMAIN: 'goa.bits-pilani.ac.in', ADMIN_EMAILS: 's0@goa.bits-pilani.ac.in', GOOGLE_CLIENT_ID: 'x', SITE, REVIEW_KEY: hex(32),
}
const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
env.VAPID_PUBLIC_KEY = Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url')
env.VAPID_PRIVATE_KEY = (await crypto.subtle.exportKey('jwk', pair.privateKey)).d

// --- a campus -----------------------------------------------------------------
async function fill(table: string, cols: number, rows: unknown[][]) {
  const each = Math.floor(100 / cols)
  const st: any[] = []
  for (let i = 0; i < rows.length; i += each) { const l = rows.slice(i, i + each); st.push(DB.prepare(`INSERT INTO ${table} VALUES ${l.map(() => `(${Array(cols).fill('?')})`)}`).bind(...l.flat())) }
  for (let i = 0; i < st.length; i += 500) await DB.batch(st.slice(i, i + 500))
}
const all = [...Array(STUDENTS).keys()]
const taking = (i: number) => [...Array(7).keys()].map((k) => pick(codes, i * 3 + k * 11))
const token = (i: number) => `t${i}`
const point = Buffer.from(await crypto.subtle.exportKey('raw', ((await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair).publicKey)).toString('base64url')
const auth = randomBytes(16).toString('base64url')
await fill('users (id, email, name, created_at)', 4, all.map((i) => [`u${i}`, `s${i}@goa.bits-pilani.ac.in`, `Student ${i}`, now]))
const hashes = await Promise.all(all.map((i) => sha(token(i))))
await fill('sessions (hash, user_id, renewed_at)', 3, all.map((i) => [hashes[i], `u${i}`, now]))
const ev = (code: string, k: number) => ({ kind: 'Quiz', code, title: `Quiz ${k}`, date: date((k % 60) - 20), start: '10:00', end: '11:00', place: 'LT1', note: '', link: '', seatLink: '', alerts: [1440] })
await fill('items (user_id, kind, id, seq, body)', 5, all.flatMap((i) => [
  ['me', 'me', { name: '', nick: '', be: 'A7', msc: '', bitsId: '', joined: 2024, done: true }],
  // Setup now fills in every earlier semester too.
  ...[...Array(35).keys()].map((k) => ['course', `c${k}`, { code: pick(codes, i + k), title: 'A course with a normal name', units: 3, sem: '2-2' }]),
  ...[...Array(15).keys()].map((k) => ['eval', `e${k}`, ev(pick(taking(i), k), i + k * 4)]),
].map(([kind, id, body], k) => [`u${i}`, kind, id, k + 1, JSON.stringify(body)])))
await fill('posts (id, seq, version, course, body, created_by, created_at, updated_by, updated_at, starts)', 10, [...Array(1500).keys()].map((k) => { const e = ev(pick(codes, k), k); return [randomUUID(), k + 1, 1, pick(codes, k), JSON.stringify(e), 'u1', now, 'u1', now, Date.parse(`${e.date}T10:00+05:30`)] }))
const terms = cleanTerms([...Array(80).keys()].map((k) => `word${k}`).join(' '))
await fill('resources (id, seq, state, body, same, sha, size, pages, created_by, created_at, updated_at, terms)', 12, [...Array(2000).keys()].map((k) => { const h = hex(32); return [randomUUID(), k + 1, 'live', JSON.stringify({ courses: [pick(codes, k)], kind: 'paper', exam: 'Midsem', year: 2023, sem: 1, name: '' }), h, h, 2e6, 10, `u${k % STUDENTS}`, now - 9 * DAY, now, terms] }))
await fill('reviews (id, course, pass, version, body, state)', 6, [...Array(3000).keys()].map((k) => [randomUUID(), pick(codes, k), hex(32), 1, JSON.stringify({ stars: 4, text: 'Start early.', term: '2026-1' }), 'shown']))
await fill('review_passes (user_id, course, blinded)', 3, all.flatMap((i) => [...new Set(taking(i))].map((c) => [`u${i}`, c, hex(32)])))
await fill('roles (email, role, value, added_by, added_at)', 5, [...Array(60).keys()].map((k) => [`s${k + 1}@goa.bits-pilani.ac.in`, 'course', codes[k], 's0', now]))
await fill('devices (id, endpoint, p256dh, auth, session, user_id, alerts, seen_at)', 8, all.map((i) => [i + 1, `https://fcm.googleapis.com/fcm/send/${i}`, point, auth, hashes[i], `u${i}`, '[1440,60]', now]))
await fill('device_courses (course, device)', 2, all.flatMap((i) => [...new Set(taking(i))].map((c) => [c, i + 1])))
await fill('professors (name, page, mail, room)', 4, [...Array(400).keys()].map((k) => [`Prof ${k}`, '', 'x@example.com', 'A101']))

await fill('own_alerts (user_id, id, at, text)', 4, all.flatMap((i) => [...Array(15).keys()].flatMap((k) => ownTimes({ ...ev('CSF213', i + k * 4), id: `e${k}` } as any, now).map(([at, text]) => [`u${i}`, `e${k}`, at, text]))))
await fill('seating (id, eval, course, starts, name, type, sha, size, user_id, created_at)', 10, [...Array(150).keys()].map((k) => [randomUUID(), `${pick(codes, k)}:Midsem:2027-03-04`, pick(codes, k), now + 9 * DAY, 'Plan', 'application/pdf', hex(32), 1e6, `u${k}`, now]))

// --- measuring ----------------------------------------------------------------
type Cost = { read: number; written: number; cpu: number; ms: number; size: number }
/** Processor time here includes this script's own overhead, so it's an upper guess. Cloudflare's machines also differ. */
async function cost(what: () => Promise<any>, times = 8): Promise<Cost> {
  const l: Cost[] = []
  for (let i = 0; i < times; i++) {
    read = written = 0
    const c = process.cpuUsage(), t = performance.now()
    const r = await what()
    const ms = performance.now() - t, u = process.cpuUsage(c)
    let size = 0
    if (r instanceof Response) { size = (await r.clone().arrayBuffer()).byteLength; if (!r.ok) throw new Error(`${r.status} ${await r.text()}`) }
    l.push({ read, written, cpu: (u.user + u.system) / 1000, ms, size })
  }
  const mid = (k: keyof Cost) => l.map((x) => x[k]).sort((a, b) => a - b)[times >> 1]!
  return { read: mid('read'), written: mid('written'), cpu: mid('cpu'), ms: mid('ms'), size: mid('size') }
}
const ask = (path: string, who = 7, init: RequestInit = {}) => handle(new Request(`${SITE}/api/${path}`, { ...init, headers: { cookie: `__Host-cg_session=${token(who)}`, origin: SITE, ...init.headers } }), env, undefined, now)
const body = (x: unknown, method = 'POST') => ({ method, body: JSON.stringify(x), headers: { 'content-type': 'application/json' } })
const table: Record<string, Record<string, string | number>> = {}
const show = (name: string, c: Cost) => { table[name] = { 'rows read': c.read, 'rows written': c.written, 'ms processor': +c.cpu.toFixed(1), KB: +(c.size / 1024).toFixed(1) }; return c }

const push = { sub: { endpoint: 'https://fcm.googleapis.com/fcm/send/7', keys: { p256dh: point, auth } }, courses: taking(7), alerts: [1440, 60] }
const open: Cost[] = []
for (const [p, init] of [['me'], ['breaks'], ['posts?since=1500'], ['schemes?since=0'], ['resources?since=2000'], ['account?since=51']] as [string, RequestInit?][]) open.push(show(`${init?.method ?? 'GET'} ${p}`, await cost(() => ask(p, 7, init))))
// The app asks for these once a day and once a week.
const daily = show('GET professors, once a day', await cost(() => ask('professors')))
const weekly = show('PUT push, once a week', await cost(() => ask('push', 7, body(push, 'PUT'))))
const first: Cost[] = []
for (const p of ['posts?since=0', 'resources?since=0', 'account?since=0']) first.push(show(`first time: ${p}`, await cost(() => ask(p))))
show('ratings', await cost(() => ask('reviews/ratings')))
show('reviews of a course', await cost(() => ask(`reviews/of/${codes[0]}`)))
show('handled (someone with a role)', await cost(() => ask('resources/handled', 1)))
show('save 1 change', await cost(async () => ask('account', 7, body({ items: [{ kind: 'eval', id: 'e1', body: { ...ev(codes[1]!, 3), place: hex(2) } }] }, 'PUT'))))
show('post an eval', await cost(() => ask('posts', 0, body({ ...ev(codes[1]!, 40), title: hex(3) })), 3))
const passes = () => ({ passes: [...Array(PASSES_AT_ONCE).keys()].map((k) => ({ course: codes[(k * 7) % codes.length], blinded: Buffer.from(ristretto255_oprf.oprf.blind(randomBytes(32)).blinded).toString('hex') })) })
let made: string[] = []
const ready = () => { made = [...Array(8)].map(() => JSON.stringify(passes())) }
ready()
show(`${PASSES_AT_ONCE} review passes`, await cost(() => ask('reviews/passes', 9, { method: 'POST', body: made.pop()! })))
const pdf = new Uint8Array(10 * 1024 * 1024).fill(65)
pdf.set(new TextEncoder().encode('%PDF-1.7\n')); pdf.set(new TextEncoder().encode('\n%%EOF'), pdf.length - 6)
for (let i = 5000; i < pdf.length - 5000; i += 7) pdf[i] = 47 + (i % 40)
show('check a 10 MB file', await cost(async () => { if (pdfProblem(pdf)) throw new Error(pdfProblem(pdf)) }))
show('notify 15 phones', await cost(() => run(env, { do: 'send', note: { title: 'Quiz 1', body: 'Tomorrow', tag: 'x', url: '/' }, until: now + DAY, devices: all.slice(0, 15).map((i) => i + 1), tries: 0 }, now, (async () => new Response(null, { status: 201 })) as any)))
const timer = show('reminder run', await cost(async () => { await remind(env, now); await tidy(env, now); await tidySeating(env, now) }, 4))
// A new third-year's first visit: 40 courses from every semester, with a review pass each, and notifications on.
const fresh = await cost(async () => {
  const id = randomUUID().slice(0, 8)
  await DB.batch([DB.prepare('INSERT INTO users (id, email, name, created_at) VALUES (?, ?, ?, ?)').bind(id, `${id}@goa.bits-pilani.ac.in`, 'New', now), DB.prepare('INSERT INTO sessions (hash, user_id, renewed_at) VALUES (?, ?, ?)').bind(await sha(`t${id}`), id, now)])
  const post = (path: string, x: unknown, method = 'POST') => ask(path, id as any, body(x, method)).then(async (r) => { if (!r.ok) throw new Error(await r.text()) })
  await post('account', { items: [...Array(40).keys()].map((k) => ({ kind: 'course', id: `c${k}`, body: { code: codes[k], title: 'A course', units: 3, sem: '2-2', order: k } })) }, 'PUT')
  for (let k = 0; k < 40; k += PASSES_AT_ONCE) await post('reviews/passes', { passes: codes.slice(k, Math.min(40, k + PASSES_AT_ONCE)).map((course) => ({ course, blinded: Buffer.from(ristretto255_oprf.oprf.blind(randomBytes(32)).blinded).toString('hex') })) })
  await post('push', { ...push, sub: { ...push.sub, endpoint: `https://fcm.googleapis.com/fcm/send/${id}` } }, 'PUT')
}, 3)
console.table(table)

// --- a busy day ---------------------------------------------------------------
const sum = (l: Cost[], k: keyof Cost) => l.reduce((n, x) => n + x[k], 0)
const n = STUDENTS * OPENS
console.log(`\nA busy day: ${STUDENTS} students, each opening the app ${OPENS} times`)
console.log(`  requests     ${(n * open.length).toLocaleString()} of 100,000`)
console.log(`  rows read    ${(n * sum(open, 'read') + 288 * timer.read + STUDENTS * daily.read).toLocaleString()} of 5,000,000 (reminders ${(288 * timer.read).toLocaleString()})`)
console.log(`  rows written ${(n * sum(open, 'written') + 288 * timer.written + Math.round((STUDENTS * weekly.written) / 7)).toLocaleString()} of 100,000`)
// Signing in writes 3 rows more than this: the person, the session and its index.
const reads = sum(first, 'read') + fresh.read, writes = fresh.written + 3
console.log(`Someone's first visit: ${reads.toLocaleString()} rows read, ${writes} written. So about ${Math.min(Math.floor(5e6 / reads), Math.floor(1e5 / writes)).toLocaleString()} people can join in one day.`)

// --- many at once ---------------------------------------------------------------
const t = performance.now()
const bad = (await Promise.all([...Array(1000).keys()].map((i) => ask(pick(['me', 'posts?since=1490', 'account?since=40', 'breaks'], i), i % STUDENTS).then((r) => r.status)))).filter((s) => s !== 200)
console.log(`1,000 requests at once: ${bad.length} failed, ${Math.round(performance.now() - t)} ms in all`)
await mf.dispose()
process.exit(bad.length ? 1 : 0)
