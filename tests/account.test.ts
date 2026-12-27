import { moveId } from '../src/core/moves'
import 'fake-indexeddb/auto'
import { createLocalJWKSet } from 'jose'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import { cleanItem } from '../src/core/account'
import type { Eval } from '../src/core/evals'
import type { Course } from '../src/core/types'
import { forgetAccount, hasChanges, syncAccount } from '../src/data/account'
import { CgDb } from '../src/data/db'
import { migrate } from './helpers'

const SITE = 'https://cg.test'
let mf: Awaited<ReturnType<typeof getPlatformProxy>>, env: any, handle: any, sha: any
let sent: string[] = []
beforeAll(async () => {
  mf = await getPlatformProxy({ persist: false })
  env = { ...(mf.env as object), ALLOWED_DOMAIN: 'x', ADMIN_EMAILS: '' }
  // Loaded by name so the app's type check doesn't pull in the server, which has its own.
  const at = '../server/'
  ;({ handle } = await import(at + 'index.ts')); ({ sha } = await import(at + 'http.ts'))
  await migrate(env.DB)
})
afterAll(() => mf.dispose())
afterEach(() => vi.unstubAllGlobals())
beforeEach(async () => {
  sent = []
  for (const t of ['items', 'sessions', 'users']) await env.DB.prepare(`DELETE FROM ${t}`).run()
  for (const who of ['asha', 'ravi']) {
    await env.DB.prepare('INSERT INTO users VALUES (?1, ?1, ?1, 0)').bind(who).run()
    await env.DB.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind(await sha(who), who, Date.now()).run()
  }
  as('asha')
})
const ask = (who: string, method: string, body?: unknown, path = '/api/account'): Promise<Response> => {
  if (body) sent.push(JSON.stringify(body))
  return handle(new Request(SITE + path, { method, headers: { cookie: `__Host-cg_session=${who}`, origin: SITE }, ...(body ? { body: JSON.stringify(body) } : {}) }), env, createLocalJWKSet({ keys: [] }))
}
const as = (who: string) => vi.stubGlobal('fetch', (path: string, init: RequestInit) => ask(who, init.method!, init.body ? JSON.parse(init.body as string) : undefined, path))
let n = 0
const device = () => new CgDb(`d${n++}`)
const course = (id: string, code: string, more: Partial<Course> = {}): Course => ({ id, code, title: code, units: 3, sem: '2-1', grade: null, order: 1, ...more })
const quiz = (id: string, more: Partial<Eval> = {}): Eval => ({ id, kind: 'Quiz', code: 'CS F213', title: 'Quiz 1', date: '2027-02-14', start: '16:00', end: '', place: '', note: '', link: '', seatLink: '', alerts: [60], ...more })
const marks = { parts: [{ id: 'm', kind: 'Midsem', name: 'Midsem', weight: 40, best: 1, items: [{ id: 'm1', name: 'Midsem', out: 60, got: 51.5, guess: false, average: null }] }] } as unknown as Course['marks']

it('brings courses, sections, evals and profile to a new device, but never grades or marks', async () => {
  const [phone, laptop] = [device(), device()]
  await phone.courses.bulkPut([course('a', 'CS F213', { grade: 'A-', expected: 'B', marks, picks: { L: 2 } }), course('b', 'MATH F211', { sem: '2-2' })])
  await phone.evals.put(quiz('q'))
  const profile = { name: '', nick: 'Ash', be: 'A7', msc: '', bitsId: '', joined: 2025, done: true, alerts: [60] }
  await phone.settings.bulkPut([{ key: 'profile', value: profile }, { key: 'target', value: '9.31' }])
  await syncAccount(phone)
  await syncAccount(laptop)
  expect(await laptop.courses.toArray()).toEqual([course('a', 'CS F213', { picks: { L: 2 } }), course('b', 'MATH F211', { sem: '2-2' })])
  expect(await laptop.evals.toArray()).toEqual([quiz('q')])
  expect((await laptop.settings.get('profile'))!.value).toEqual(profile)
  expect((await laptop.settings.get('sem'))!.value).toBe('2-2')
  const held = JSON.stringify([(await env.DB.prepare('SELECT * FROM items').all()).results, sent])
  expect(held).not.toMatch(/grade|marks|expected|A-|51\.5|9\.31|got/)
  expect(await hasChanges(phone)).toBe(false)
})
it('the server refuses anything with a grade, a mark or an unknown field', async () => {
  const body = { code: 'CS F213', title: 'x', units: 3, sem: '2-1', order: 1 }
  const put = async (items: unknown) => (await ask('asha', 'PUT', { items })).status
  for (const bad of [{ grade: 'A' }, { grade: null }, { marks }, { expected: 'B' }, { cgpa: 9 }, { picks: { L: 1, got: 5 } }, { sem: '9-9' }]) expect(await put([{ kind: 'course', id: 'a', body: { ...body, ...bad } }])).toBe(400)
  expect(cleanItem({ kind: 'eval', id: 'q', body: { ...quiz('q'), got: 5 } })).toBeNull()
  expect(await put([{ kind: 'grade', id: 'a', body: {} }])).toBe(400)
  expect(await put([{ kind: 'course', id: 'a', body }])).toBe(200)
  expect((await ask('nobody', 'GET')).status).toBe(401)
})
it('carries changes both ways, and a change made here isn’t undone by an older one', async () => {
  const [phone, laptop] = [device(), device()]
  await phone.courses.bulkPut([course('a', 'CS F213', { grade: 'B', marks }), course('b', 'MATH F211')])
  await syncAccount(phone); await syncAccount(laptop)
  await laptop.courses.update('a', { picks: { L: 3 } })
  await laptop.courses.delete('b')
  await syncAccount(laptop)
  await phone.courses.update('a', { units: 4 })
  await syncAccount(phone); await syncAccount(laptop)
  expect(await phone.courses.toArray()).toEqual([course('a', 'CS F213', { grade: 'B', marks, units: 4 })])
  expect(await laptop.courses.toArray()).toEqual([course('a', 'CS F213', { units: 4 })])
})
it('removing a course elsewhere never removes a grade from this device', async () => {
  const [phone, laptop] = [device(), device()]
  await phone.courses.bulkPut([course('a', 'CS F213', { grade: 'A' })])
  await syncAccount(phone); await syncAccount(laptop)
  await laptop.courses.clear()
  await syncAccount(laptop); await syncAccount(phone); await syncAccount(phone); await syncAccount(laptop)
  expect(await phone.courses.count()).toBe(1)
  expect(await laptop.courses.count()).toBe(0)
  // Undone on the laptop, so they're joined again.
  await laptop.courses.put(course('a', 'CS F213', { units: 5 }))
  await syncAccount(laptop); await syncAccount(phone)
  expect(await phone.courses.toArray()).toEqual([course('a', 'CS F213', { grade: 'A', units: 5 })])
})
it('a dropped course leaves the other devices without its W being sent, and putting it back brings it back', async () => {
  const [phone, laptop] = [device(), device()]
  await phone.courses.bulkPut([course('a', 'CS F213', { picks: { L: 2 } }), course('b', 'MATH F211')])
  await syncAccount(phone); await syncAccount(laptop)
  await phone.courses.update('a', { grade: 'W' })
  expect(await hasChanges(phone)).toBe(true)
  await syncAccount(phone); await syncAccount(laptop); await syncAccount(phone)
  expect((await laptop.courses.toArray()).map((c) => c.id)).toEqual(['b'])
  expect((await phone.courses.get('a'))!.grade).toBe('W')
  expect(await hasChanges(phone)).toBe(false)
  expect(JSON.stringify([(await env.DB.prepare('SELECT * FROM items').all()).results, sent])).not.toMatch(/grade|"W"/)
  await phone.courses.update('a', { grade: null })
  await syncAccount(phone); await syncAccount(laptop)
  expect(await laptop.courses.get('a')).toEqual(course('a', 'CS F213', { picks: { L: 2 } }))
})
it('a W given on two devices, or before the first sync, stays on both', async () => {
  const [phone, laptop] = [device(), device()]
  await phone.courses.put(course('a', 'CS F213'))
  await syncAccount(phone); await syncAccount(laptop)
  await phone.courses.update('a', { grade: 'W' }); await laptop.courses.update('a', { grade: 'W' })
  await syncAccount(phone); await syncAccount(laptop); await syncAccount(phone); await syncAccount(laptop)
  for (const d of [phone, laptop]) { expect((await d.courses.get('a'))?.grade).toBe('W'); expect(await hasChanges(d)).toBe(false) }
  const old = device()
  await old.courses.bulkPut([course('x', 'EEE F111', { grade: 'W' }), course('y', 'BIO F110')])
  await syncAccount(old); await syncAccount(laptop)
  expect((await old.courses.get('x'))!.grade).toBe('W')
  expect((await laptop.courses.toArray()).map((c) => c.id).sort()).toEqual(['a', 'y'])
})

it('joins the same course or eval added on two devices, and keeps its grade and photos', async () => {
  const [phone, laptop] = [device(), device()]
  await phone.courses.put(course('a', 'CS F213')); await phone.evals.put(quiz('p'))
  await syncAccount(phone)
  await laptop.courses.put(course('z', 'cs f213', { grade: 'A' })); await laptop.evals.put(quiz('l'))
  await laptop.files.put({ id: 'f', evalId: 'l', role: 'notice', name: 'n', blob: new Blob() })
  await syncAccount(laptop)
  expect(await laptop.courses.toArray()).toEqual([course('a', 'CS F213', { grade: 'A' })])
  expect((await laptop.evals.toArray()).map((e) => e.id)).toEqual(['p'])
  expect((await laptop.files.toArray())[0]!.evalId).toBe('p')
  // Importing a sheet gives every course a new id.
  await phone.courses.clear(); await phone.courses.put(course('new', 'CS F213', { grade: 'B' }))
  await syncAccount(phone); await syncAccount(laptop)
  expect(await laptop.courses.toArray()).toEqual([course('new', 'CS F213', { grade: 'A' })])
  expect(await hasChanges(laptop)).toBe(false)
})
it('signing out and in again keeps one copy, and accounts never mix', async () => {
  const phone = device()
  await phone.courses.put(course('a', 'CS F213', { grade: 'A' }))
  await syncAccount(phone); await forgetAccount(phone); await syncAccount(phone)
  expect(await phone.courses.toArray()).toEqual([course('a', 'CS F213', { grade: 'A' })])
  as('ravi')
  const other = device()
  await syncAccount(other)
  expect(await other.courses.count()).toBe(0)
})
it('sends a big account in pieces, and deleting it erases everything', async () => {
  const [phone, laptop] = [device(), device()]
  await phone.evals.bulkPut(Array.from({ length: 230 }, (_, i) => quiz(`q${i}`, { title: `Quiz ${i}`, note: 'न'.repeat(200) })))
  await syncAccount(phone); await syncAccount(laptop)
  expect(await laptop.evals.count()).toBe(230)
  expect((await ask('asha', 'DELETE')).status).toBe(200)
  expect((await ask('asha', 'GET')).status).toBe(401)
  expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM items').first('n')).toBe(0)
})
it('carries your own days off, and the shared ones you turned off, to your other devices', async () => {
  const [phone, laptop] = [device(), device()]
  const trip = { id: 't', name: 'Home', first: '2027-03-01', last: '2027-03-04' }
  await phone.ownBreaks.put(trip); await phone.ignoredBreaks.put({ id: 'mids' })
  await laptop.ownBreaks.put({ ...trip, id: 'same' })
  await syncAccount(phone); await syncAccount(laptop)
  expect(await laptop.ownBreaks.toArray()).toEqual([trip])
  expect(await laptop.ignoredBreaks.toArray()).toEqual([{ id: 'mids' }])
  expect([await laptop.courses.count(), await laptop.evals.count()]).toEqual([0, 0])
  await laptop.ownBreaks.clear(); await laptop.ignoredBreaks.clear()
  await syncAccount(laptop); await syncAccount(phone)
  expect([await phone.ownBreaks.count(), await phone.ignoredBreaks.count(), await hasChanges(phone)]).toEqual([0, 0, false])
  const put = async (item: unknown) => (await ask('asha', 'PUT', { items: [item] })).status
  expect(await put({ kind: 'break', id: 'x', body: { name: '', first: '2027-03-04', last: '2027-03-01' } })).toBe(400)
  expect(await put({ kind: 'break', id: 'x', body: { ...trip, grade: 'A' } })).toBe(400)
  expect(await put({ kind: 'ignore', id: 'x', body: { got: 5 } })).toBe(400)
  expect(await put({ kind: 'ignore', id: 'x', body: 'A' })).toBe(400)
})
it('carries a moved class to your other devices, and putting it back too', async () => {
  const [phone, laptop] = [device(), device()]
  const body = { code: 'CS F212', sem: '2-2', kind: 'L' as const, section: 1, day: 3, from: 2, to: 3, room: 'C304', rest: [], date: '', toDate: '', toDay: 5, start: 630, place: 'D101' }
  const move = { ...body, id: moveId(body) }
  await phone.moves.put(move); await laptop.moves.put({ ...move, start: 600 })
  await syncAccount(phone); await syncAccount(laptop)
  expect(await laptop.moves.count()).toBe(1)
  await syncAccount(phone)
  expect(await phone.moves.toArray()).toEqual(await laptop.moves.toArray())
  expect(await laptop.courses.count()).toBe(0)
  await laptop.moves.clear()
  await syncAccount(laptop); await syncAccount(phone)
  expect([await phone.moves.count(), await hasChanges(phone)]).toEqual([0, false])
})

it('two devices finishing setup at the same moment end up with one of each course', async () => {
  const [phone, laptop] = [device(), device()]
  await phone.courses.bulkPut([course('p1', 'CS F213', { grade: 'B' }), course('z2', 'MATH F211', { expected: 'A', guess: true })])
  await laptop.courses.bulkPut([course('l1', 'CS F213', { marks }), course('a2', 'math f211', { expected: 'B' })])
  // Both read an empty account before either saves.
  vi.stubGlobal('navigator', {}) // no locks, as these stand for two devices
  const online = globalThis.fetch
  let reads = 0, open = () => {}
  const both = new Promise<void>((r) => (open = r))
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    const r = await online(path, init)
    if (init.method === 'GET' && reads < 2) { if (++reads === 2) open(); await both }
    return r
  })
  await Promise.all([syncAccount(phone), syncAccount(laptop)])
  for (const d of [phone, laptop, phone, laptop]) await syncAccount(d)
  const ids = async (d: CgDb) => (await d.courses.toArray()).map((c) => c.id).sort()
  expect(await ids(phone)).toHaveLength(2)
  expect(await ids(laptop)).toEqual(await ids(phone))
  expect((await phone.courses.toArray()).find((c) => c.code === 'CS F213')!.grade).toBe('B')
  expect((await laptop.courses.toArray()).find((c) => c.code === 'CS F213')!.marks).toEqual(marks)
  expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM items WHERE kind = 'course' AND body != ''").first()).n).toBe(2)
  expect(await hasChanges(phone) || await hasChanges(laptop)).toBe(false)
})

it('mends an account that already has every course twice, keeping grades and marks', async () => {
  const [phone, laptop] = [device(), device()]
  const body = (code: string) => JSON.stringify({ code, title: code, units: 3, sem: '2-1', order: 1 })
  let seq = 1
  for (const id of ['a', 'b']) for (const code of ['CS F213', 'MATH F211']) await env.DB.prepare("INSERT INTO items (user_id, kind, id, seq, body) VALUES ('asha', 'course', ?, ?, ?)").bind(`${id}${code}`, seq++, body(code)).run()
  await phone.courses.put(course('bCS F213', 'CS F213', { grade: 'A-', expected: 'B' }))
  await laptop.courses.put(course('aCS F213', 'CS F213', { marks }))
  for (const d of [phone, laptop, phone, laptop]) await syncAccount(d)
  for (const d of [phone, laptop]) expect((await d.courses.toArray()).map((c) => c.id).sort()).toEqual(['aCS F213', 'aMATH F211'])
  expect(await phone.courses.get('aCS F213')).toMatchObject({ grade: 'A-', expected: 'B' })
  expect(await laptop.courses.get('aCS F213')).toMatchObject({ marks })
  expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM items WHERE body != ''").first()).n).toBe(2)
})

it('a course removed on one device goes from the other, even if a shared marking scheme filled in its marks', async () => {
  const [phone, laptop] = [device(), device()]
  await phone.courses.put(course('a', 'CS F213'))
  await syncAccount(phone); await syncAccount(laptop)
  const empty = { shape: 'x', goal: null, parts: [{ ...marks!.parts[0]!, items: [{ ...marks!.parts[0]!.items[0]!, got: null }] }] } as unknown as Course['marks']
  await laptop.courses.update('a', { marks: empty })
  await phone.courses.delete('a')
  await syncAccount(phone); await syncAccount(laptop)
  expect(await laptop.courses.count()).toBe(0)
})
