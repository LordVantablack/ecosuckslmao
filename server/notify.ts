import { codeKey } from '../src/core/cgpa'
import { ALERTS, OWN_ALERTS, anyTime, nameOf, timeText, type Eval } from '../src/core/evals'
import type { Scheme } from '../src/core/scheme'
import type { Offering } from '../src/core/timetable'
import data from '../src/data/timetable.json'
import type { User } from './auth'
import { Fail, type Env } from './http'
import { encrypt, isPushService, signer, unb64, type Target } from './webpush'

export interface Note { title: string; body: string; tag: string; url: string }
export type Job =
  | { do: 'announce'; post: string; version: number }
  | { do: 'averages'; course: string; code: string; term: string; version: number }
  | { do: 'send'; note: Note; until: number; devices: number[]; tries: number }

const MIN = 60000
/** Long enough to fix a typo before anyone is told. */
const WAIT = 120
/** Cloudflare's free plan allows 50 outside requests and 10 ms of processing per run, and each message has to be encrypted. */
const CHUNK = 15
const PAGE = 1000

// --- turning notifications on -------------------------------------------------
const MAX_DEVICES = 10
const bytes = (s: unknown, n: number) => { try { return typeof s === 'string' && unb64(s).length === n } catch { return false } }

export async function saveDevice(env: Env, u: User, session: string, x: any, now: number) {
  const { endpoint, keys } = x?.sub ?? {}
  const courses = Array.isArray(x?.courses) ? [...new Set<string>(x.courses.map((c: unknown) => codeKey(String(c))))] : []
  const alerts = Array.isArray(x?.alerts) ? ALERTS.map((a) => a[0]).filter((a) => x.alerts.includes(a)) : []
  if (!isPushService(endpoint) || !bytes(keys?.p256dh, 65) || !bytes(keys?.auth, 16)) throw new Fail(400, 'This browser’s notifications aren’t supported.')
  if (courses.length > 20 || courses.some((c) => !/^[A-Z0-9/-]{1,20}$/.test(c))) throw new Fail(400, 'Those courses don’t look right.')
  const id = '(SELECT id FROM devices WHERE endpoint = ?)'
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO devices (endpoint, p256dh, auth, session, user_id, alerts, seen_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
      ON CONFLICT (endpoint) DO UPDATE SET p256dh = ?2, auth = ?3, session = ?4, user_id = ?5, alerts = ?6, seen_at = ?7`).bind(endpoint, keys.p256dh, keys.auth, session, u.id, JSON.stringify(alerts), now),
    env.DB.prepare(`DELETE FROM device_courses WHERE device = ${id}`).bind(endpoint),
    ...courses.map((c) => env.DB.prepare(`INSERT INTO device_courses (course, device) VALUES (?, ${id})`).bind(c, endpoint)),
    env.DB.prepare('DELETE FROM devices WHERE user_id = ?1 AND id NOT IN (SELECT id FROM devices WHERE user_id = ?1 ORDER BY seen_at DESC, id DESC LIMIT ?2)').bind(u.id, MAX_DEVICES),
  ])
}
export async function removeDevice(env: Env, u: User, endpoint: unknown) {
  await env.DB.prepare('DELETE FROM devices WHERE endpoint = ? AND user_id = ?').bind(String(endpoint ?? ''), u.id).run()
}

// --- what to say --------------------------------------------------------------
export const startsAt = (e: Pick<Eval, 'date' | 'start'>) => Date.parse(`${e.date}T${e.start || '00:00'}:00+05:30`)
/** When there's no point telling anyone any more. */
const overAt = (e: Pick<Eval, 'date' | 'start' | 'end'>) => (e.start ? Date.parse(`${e.date}T${e.end > e.start ? e.end : e.start}:00+05:30`) : startsAt(e) + 1440 * MIN)
const when = (e: Eval) => [new Date(e.date + 'T00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }), timeText(e)].filter(Boolean).join(', ')
const facts = (e: Eval) => [when(e), e.place].filter(Boolean).join(', ')

type Told = Pick<Eval, 'date' | 'start' | 'end' | 'place' | 'seatLink'>
/** Null when nothing changed that people need to know. A reworded note isn't worth a buzz. */
export function announcement(e: Eval, told: Told | null, deleted: boolean): Pick<Note, 'title' | 'body'> | null {
  const name = nameOf(e)
  if (deleted) return told && { title: `${name} removed`, body: `It was on ${facts({ ...e, ...told })}.` }
  if (!told) return { title: e.exam ? `${name}: details added` : `New: ${name}`, body: facts(e) }
  const old = { ...e, ...told }
  const said = [
    when(e) !== when(old) && `Now ${when(e)}. It was ${when(old)}.`,
    e.place !== old.place && (e.place ? `Now in ${e.place}${old.place ? `, not ${old.place}` : ''}.` : 'The room isn’t known any more.'),
    e.seatLink !== old.seatLink && e.seatLink && 'The seating plan is up.',
  ].filter(Boolean)
  return said.length ? { title: `${name} ${when(e) !== when(old) || e.place !== old.place ? 'changed' : 'update'}`, body: said.join(' ') } : null
}

// --- telling people -----------------------------------------------------------
export const announceSoon = (env: Env, post: string, version: number) =>
  // The post is already saved, so a queue problem mustn't look like it failed.
  env.JOBS.send({ do: 'announce', post, version }, { delaySeconds: WAIT }).catch((err) => console.error('not announced', post, err))

/** Queues a notification for everyone taking the course. `alert` limits it to devices that asked for that reminder. */
async function tell(env: Env, course: string, note: Note, until: number, alert?: (chosen: number[]) => boolean) {
  for (let after = 0; ; ) {
    const { results } = await env.DB.prepare('SELECT d.id, d.alerts FROM device_courses c JOIN devices d ON d.id = c.device WHERE c.course = ? AND d.id > ? ORDER BY d.id LIMIT ?')
      .bind(course, after, PAGE).all<{ id: number; alerts: string }>()
    const ids = results.filter((r) => !alert || alert(JSON.parse(r.alerts))).map((r) => r.id)
    const jobs: { body: Job }[] = []
    for (let i = 0; i < ids.length; i += CHUNK) jobs.push({ body: { do: 'send', note, until, devices: ids.slice(i, i + CHUNK), tries: 0 } })
    if (jobs.length) await env.JOBS.sendBatch(jobs)
    if (results.length < PAGE) return
    after = results.at(-1)!.id
  }
}

async function announce(env: Env, job: Extract<Job, { do: 'announce' }>, now: number) {
  const p = await env.DB.prepare('SELECT course, body, told, deleted FROM posts WHERE id = ? AND version = ?').bind(job.post, job.version).first<{ course: string; body: string; told: string | null; deleted: number }>()
  if (!p) return // changed again since, and that change has its own job
  const e = { ...(JSON.parse(p.body) as Eval), id: job.post }
  const old = p.told ? (JSON.parse(p.told) as Told) : null
  const say = announcement(e, old, !!p.deleted)
  const until = Math.max(overAt(e), old ? overAt(old) : 0)
  if (!say || until <= now) return
  await tell(env, p.course, { ...say, tag: job.post, url: `/?eval=${job.post}` }, until)
  const { date, start, end, place, seatLink } = e
  await env.DB.prepare('UPDATE posts SET told = ? WHERE id = ?').bind(p.deleted ? null : JSON.stringify({ date, start, end, place, seatLink }), job.post).run()
}

export const announceAverages = (env: Env, course: string, code: string, term: string, version: number) =>
  env.JOBS.send({ do: 'averages', course, code, term, version }, { delaySeconds: WAIT }).catch((err) => console.error('not announced', course, err))

async function averages(env: Env, job: Extract<Job, { do: 'averages' }>, now: number) {
  const row = await env.DB.prepare('SELECT body, told FROM schemes WHERE course = ? AND term = ? AND version = ? AND deleted = 0').bind(job.course, job.term, job.version).first<{ body: string; told: string }>()
  if (!row) return // changed again since, and that change has its own job
  const told = JSON.parse(row.told) as Record<string, number>
  const known = (JSON.parse(row.body) as Scheme).parts.flatMap((p) => p.items).filter((i) => i.average !== null)
  const news = known.filter((i) => told[i.id] !== i.average)
  if (!news.length) return
  const body = news.length > 3 ? `Averages for ${news.length} evals.` : news.map((i) => `${i.name}: ${i.average} out of ${i.out}`).join(', ')
  await tell(env, job.course, { title: `${job.code} class average`, body, tag: `avg-${job.course}`, url: `/?marks=${encodeURIComponent(job.code)}` }, now + 1440 * MIN)
  await env.DB.prepare('UPDATE schemes SET told = ? WHERE course = ? AND term = ?').bind(JSON.stringify(Object.fromEntries(known.map((i) => [i.id, i.average]))), job.course, job.term).run()
}

async function send(env: Env, job: Extract<Job, { do: 'send' }>, now: number, post: typeof fetch) {
  if (job.until <= now) return
  const { results } = await env.DB.prepare(`SELECT id, endpoint, p256dh, auth FROM devices WHERE id IN (${job.devices.map(() => '?').join()})`).bind(...job.devices).all<Target & { id: number }>()
  const sign = signer(env, now)
  const gone: number[] = []
  const again: number[] = []
  await Promise.all(results.map(async (d) => {
    try {
      const r = await post(d.endpoint, {
        method: 'POST', redirect: 'manual', body: await encrypt(JSON.stringify(job.note), d),
        headers: { authorization: await sign(d.endpoint), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(Math.min(2 * 86400, Math.ceil((job.until - now) / 1000))), urgency: 'high' },
      })
      await r.body?.cancel()
      if (r.status === 404 || r.status === 410) gone.push(d.id)
      else if (r.status === 429 || r.status >= 500) again.push(d.id)
      else if (!r.ok) console.error('push refused', new URL(d.endpoint).hostname, r.status)
    } catch (err) { console.error('push failed', err); again.push(d.id) }
  }))
  if (gone.length) await env.DB.prepare(`DELETE FROM devices WHERE id IN (${gone.map(() => '?').join()})`).bind(...gone).run()
  if (again.length && job.tries < 5) await env.JOBS.send({ ...job, devices: again, tries: job.tries + 1 }, { delaySeconds: 30 * 2 ** job.tries })
}

export const run = (env: Env, job: Job, now = Date.now(), post: typeof fetch = fetch) => (job.do === 'announce' ? announce(env, job, now) : job.do === 'averages' ? averages(env, job, now) : send(env, job, now, post))

// --- reminders ----------------------------------------------------------------
/** With no time set, "1 day before" means 8 PM the evening before, as in the calendar file. */
function reminders(e: Eval): { at: number; text: string; wants: (chosen: number[]) => boolean }[] {
  const t = startsAt(e)
  if (e.start) return ALERTS.map(([m, label]) => ({ at: t - m * MIN, text: m === 1440 ? 'Tomorrow' : `In ${label}`, wants: (c) => c.includes(m) }))
  return [
    { at: t - (10080 - 1200) * MIN, text: 'In 1 week', wants: (c) => c.includes(10080) },
    { at: t - 240 * MIN, text: 'Tomorrow', wants: (c) => c.some((m) => m < 10080) },
  ]
}

/** Midsems and compres from the timetable, for courses where nobody has posted details. */
const EXAMS: { course: string; e: Eval }[] = Object.entries(data.courses as unknown as Record<string, Offering>).flatMap(([code, o]) =>
  ([['Midsem', o.m], ['Compre', o.c]] as const).flatMap(([kind, x]) => {
    if (!x) return []
    const exam = `${codeKey(code)}:${kind}:${x[0]}`
    return [{ course: codeKey(code), e: { id: exam, exam, kind, code, title: '', date: x[0], start: x[1] ?? '', end: x[2] ?? '', place: '', note: '', link: '', seatLink: '', alerts: [] } }]
  }))

/** When something they added for themselves goes off, at the times they chose for it. Saved with it, in own_alerts. */
export function ownTimes(e: Eval, now: number): [number, string][] {
  if (e.exam || e.done) return [] // the course's own reminders cover the ones with `exam`
  // With no time set, several choices can mean the same moment.
  const times = new Map(OWN_ALERTS.filter(([m]) => e.alerts.includes(m)).map(([m, label]) => [startsAt(e) - (e.start ? m : anyTime(m)) * MIN, m === 0 ? (e.start ? 'Now' : 'Today') : m === 1440 || (!e.start && m < 1440) ? 'Tomorrow' : `In ${label}`]))
  return [...times].filter(([at]) => at > now - 15 * MIN)
}

/** These go only to their own devices. */
async function remindOwn(env: Env, now: number): Promise<boolean> {
  const { results } = await env.DB.prepare(`SELECT a.user_id, a.id, a.at, a.text, i.body FROM own_alerts a JOIN items i ON i.user_id = a.user_id AND i.kind = 'eval' AND i.id = a.id
    WHERE a.at > ? AND a.at <= ? AND i.body != '' AND EXISTS (SELECT 1 FROM devices d WHERE d.user_id = a.user_id)`).bind(now - 15 * MIN, now).all<{ user_id: string; id: string; at: number; text: string; body: string }>()
  const due = results.map((r) => ({ user: r.user_id, e: { ...(JSON.parse(r.body) as Eval), id: r.id }, text: r.text, key: `${r.user_id} ${r.id} ${r.at}` }))
  for (const r of due) {
    if (await env.DB.prepare('SELECT 1 FROM reminded WHERE key = ?').bind(r.key).first()) continue
    const devices = (await env.DB.prepare('SELECT id FROM devices WHERE user_id = ?').bind(r.user).all<{ id: number }>()).results.map((d) => d.id)
    const note: Note = { title: nameOf(r.e), body: [r.text, timeText(r.e), r.e.place].filter(Boolean).join(', '), tag: r.e.id, url: `/?eval=${encodeURIComponent(r.e.id)}` }
    // One that goes off right at its time still needs a while to arrive.
    if (devices.length) await env.JOBS.send({ do: 'send', note, until: Math.max(overAt(r.e), now + 60 * MIN), devices, tries: 0 })
    await env.DB.prepare('INSERT OR IGNORE INTO reminded (key, at) VALUES (?, ?)').bind(r.key, now).run()
  }
  return due.length > 0
}

/** Runs every 5 minutes. Looks back 15, so one missed run doesn't lose a reminder. */
export async function remind(env: Env, now: number, exams = EXAMS) {
  const own = await remindOwn(env, now)
  const { results } = await env.DB.prepare('SELECT id, course, body FROM posts WHERE deleted = 0 AND starts BETWEEN ? AND ?').bind(now - 1440 * MIN, now + 8 * 1440 * MIN).all<{ id: string; course: string; body: string }>()
  const posted = results.map((r) => ({ course: r.course, e: { ...(JSON.parse(r.body) as Eval), id: r.id } }))
  const due = [...posted, ...exams.filter((x) => Math.abs(startsAt(x.e) - now) < 9 * 1440 * MIN)].flatMap(({ course, e }) =>
    reminders(e).filter((r) => r.at <= now && r.at > now - 15 * MIN).map((r) => ({ course, e, ...r, key: `${e.id} ${r.at}` })))
  for (const r of due) {
    if (await env.DB.prepare('SELECT 1 FROM reminded WHERE key = ?').bind(r.key).first()) continue
    // A posted exam replaces the timetable's, even if it moved to another week.
    if (!posted.some((p) => p.e === r.e) && (await env.DB.prepare('SELECT 1 FROM posts WHERE exam = ? AND deleted = 0').bind(r.e.exam).first())) continue
    await tell(env, r.course, { title: nameOf(r.e), body: [r.text, timeText(r.e), r.e.place].filter(Boolean).join(', '), tag: r.e.id, url: `/?eval=${encodeURIComponent(r.e.id)}` }, overAt(r.e), r.wants)
    await env.DB.prepare('INSERT OR IGNORE INTO reminded (key, at) VALUES (?, ?)').bind(r.key, now).run()
  }
  if (own || due.length) await env.DB.batch([
    env.DB.prepare('DELETE FROM reminded WHERE at < ?').bind(now - 30 * 1440 * MIN),
    env.DB.prepare('DELETE FROM own_alerts WHERE at < ?').bind(now - 1440 * MIN),
  ])
}
