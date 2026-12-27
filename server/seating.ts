import { safeUrl } from '../src/core/evals'
import { pdfProblem } from '../src/core/resources'
import { canPost, postsAs } from '../src/core/roles'
import { examOf, MAX_PLAN, PLANS_PER_EVAL, PLANS_PER_PERSON, type ReportedSeating, type Seating } from '../src/core/seating'
import type { User } from './auth'
import { Fail, type Env } from './http'
import { logged } from './log'
import { startsAt } from './notify'
import { storageLimit, STORED } from './resources'

const DAY = 86400000
interface Row { id: string; eval: string; course: string; name: string; type: string; user_id: string; created_at: number; by: string; roles: string; reports: string }
const SELECT = `SELECT s.*, u.name AS by, (SELECT json_group_array(json_object('role', r.role, 'value', r.value)) FROM roles r WHERE r.email = u.email) AS roles, (SELECT json_group_array(f.reason) FROM seating_flags f WHERE f.seating = s.id) AS reports FROM seating s JOIN users u ON u.id = s.user_id`
const path = (id: string) => `seating/${id}`
/** Only people who can take a plan down see whose it is. */
const show = (r: Row, u: User): Seating => ({ id: r.id, name: r.name, type: r.type, by: canPost(u, r.course) || r.user_id === u.id ? r.by : (postsAs(JSON.parse(r.roles), r.course) ?? 'Another student'), at: r.created_at, mine: r.user_id === u.id, ...(canPost(u, r.course) ? { reports: JSON.parse(r.reports) } : {}) })

/** The exam a plan is for: one in the timetable, or one that's been posted. */
async function target(env: Env, key: string, now: number) {
  const post = await env.DB.prepare('SELECT course, starts FROM posts WHERE (id = ?1 OR exam = ?1) AND deleted = 0').bind(key).first<{ course: string; starts: number }>()
  const exam = examOf(key)
  const t = post ?? (exam && { course: exam.course, starts: startsAt({ date: exam.date, start: '' }) })
  if (!t) throw new Fail(404, 'That eval has been removed.')
  if (t.starts + DAY < now) throw new Fail(410, 'That exam is over, so its seating plans are gone.')
  if (t.starts > now + 200 * DAY) throw new Fail(400, 'That exam is too far away.')
  return t
}
async function find(env: Env, id: string) {
  const r = await env.DB.prepare(`${SELECT} WHERE s.id = ?`).bind(id).first<Row>()
  if (!r) throw new Fail(404, 'That seating plan has been removed.')
  return r
}

export async function listSeating(env: Env, u: User, key: string) {
  return (await env.DB.prepare(`${SELECT} WHERE s.eval = ? ORDER BY s.created_at`).bind(key).all<Row>()).results.map((r) => show(r, u))
}
/** Reported plans this person can remove. */
export async function reportedSeating(env: Env, u: User): Promise<ReportedSeating[]> {
  if (!u.admin && !u.roles.length) return []
  const { results } = await env.DB.prepare(`${SELECT} WHERE s.id IN (SELECT seating FROM seating_flags) ORDER BY s.created_at LIMIT 200`).all<Row>()
  return results.filter((r) => canPost(u, r.course)).map((r) => ({ ...show(r, u), eval: r.eval, course: r.course }))
}

const kindOf = (b: Uint8Array) => (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg' : pdfProblem(b) ? null : 'application/pdf')

export async function addSeating(env: Env, u: User, key: string, name: string, req: Request, now: number) {
  const t = await target(env, key, now)
  if (Number(req.headers.get('content-length')) > MAX_PLAN) throw new Fail(413, `That’s over ${MAX_PLAN / 1048576} MB. Add a photo of it instead.`)
  const bytes = new Uint8Array(await req.arrayBuffer())
  if (bytes.length > MAX_PLAN) throw new Fail(413, `That’s over ${MAX_PLAN / 1048576} MB. Add a photo of it instead.`)
  const linked = req.headers.get('content-type') === 'text/uri-list'
  if (linked && (bytes.length > 2000 || !safeUrl(new TextDecoder().decode(bytes)))) throw new Fail(400, 'That link doesn’t look right. Paste the full web address.')
  const type = linked ? 'link' : kindOf(bytes)
  if (!type) throw new Fail(400, 'That isn’t a photo or PDF we can open.')
  const sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((x) => x.toString(16).padStart(2, '0')).join('')
  const id = crypto.randomUUID()
  const clean = name.replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim().slice(0, 80) || 'Seating plan'
  // The counts and the space left are checked in the same step that adds it, so nobody can slip past by sending many at once.
  const done = await env.DB.prepare(`INSERT INTO seating SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10
    WHERE (SELECT COUNT(*) FROM seating WHERE eval = ?2) < ${PLANS_PER_EVAL} AND (SELECT COUNT(*) FROM seating WHERE user_id = ?9) < ${PLANS_PER_PERSON} AND ${STORED} + ?8 <= ?11`)
    .bind(id, key, t.course, t.starts, clean, type, sha, bytes.length, u.id, now, storageLimit(env)).run().catch((e) => { throw String(e).includes('UNIQUE') ? new Fail(409, 'Someone has already added this one.') : e })
  if (!done.meta.changes) throw new Fail(409, 'No more seating plans fit here. Remove a wrong one first.')
  try { await env.FILES.put(path(id), bytes, { httpMetadata: { contentType: linked ? 'text/uri-list' : type } }) } catch (e) {
    await env.DB.prepare('DELETE FROM seating WHERE id = ?').bind(id).run()
    throw e
  }
  return show(await find(env, id), u)
}

export async function openSeating(env: Env, id: string): Promise<Response> {
  const r = await find(env, id)
  const o = await env.FILES.get(path(id))
  if (!o) throw new Fail(404, 'That seating plan has been removed.')
  if (r.type === 'link') return new Response(null, { status: 302, headers: { location: safeUrl(await o.text())!, 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer' } })
  return new Response(o.body, { headers: { 'content-type': r.type, 'content-length': String(o.size), 'content-disposition': 'inline', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=3600' } })
}

/** Your own, or any in a course you look after. Only the second kind goes in the change log. */
export async function removeSeating(env: Env, u: User, id: string, now: number) {
  const r = await find(env, id)
  if (r.user_id !== u.id && !canPost(u, r.course)) throw new Fail(403, 'You can only remove your own.')
  await env.DB.batch([
    env.DB.prepare('DELETE FROM seating WHERE id = ?').bind(id),
    ...(r.user_id === u.id ? [] : [logged(env, u, { action: 'seating.remove', course: r.course, target: r.course, detail: `${r.name}, added by ${r.by}` }, now)]),
    env.DB.prepare('DELETE FROM seating_flags WHERE seating = ?').bind(id),
  ])
  await env.FILES.delete(path(id))
}
export async function flagSeating(env: Env, u: User, id: string, reason: unknown) {
  if (typeof reason !== 'string' || !reason.trim() || reason.length > 300) throw new Fail(400, 'Say what’s wrong, in under 300 characters.')
  await find(env, id)
  await env.DB.prepare('INSERT INTO seating_flags VALUES (?1, ?2, ?3) ON CONFLICT DO UPDATE SET reason = ?3').bind(id, u.id, reason.trim()).run()
}
/** The reports were wrong. */
export async function keepSeating(env: Env, u: User, id: string, now: number) {
  const r = await find(env, id)
  if (!canPost(u, r.course)) throw new Fail(403, 'You can’t decide on this one.')
  await env.DB.batch([env.DB.prepare('DELETE FROM seating_flags WHERE seating = ?').bind(id), logged(env, u, { action: 'seating.keep', course: r.course, target: r.course, detail: r.name }, now)])
}

async function drop(env: Env, ids: string[]) {
  if (!ids.length) return
  await env.FILES.delete(ids.map(path))
  await env.DB.batch(['DELETE FROM seating_flags WHERE seating IN', 'DELETE FROM seating WHERE id IN'].map((q) => env.DB.prepare(`${q} (SELECT value FROM json_each(?))`).bind(JSON.stringify(ids))))
}
/** Runs with the reminders. An exam that was moved keeps its plans until the new date. One whose post was removed loses them. */
// Two joins, because one with OR reads every post for every plan.
export async function tidySeating(env: Env, now: number) {
  const { results } = await env.DB.prepare(`SELECT s.id FROM seating s LEFT JOIN posts p ON p.id = s.eval AND p.deleted = 0 LEFT JOIN posts x ON x.exam = s.eval AND x.deleted = 0
    WHERE COALESCE(p.starts, x.starts, s.starts) < ? OR (p.id IS NULL AND s.eval NOT LIKE '%:%') LIMIT 100`).bind(now - DAY).all<{ id: string }>()
  await drop(env, results.map((r) => r.id))
}
export async function forgetSeating(env: Env, u: User) {
  await drop(env, (await env.DB.prepare('SELECT id FROM seating WHERE user_id = ?').bind(u.id).all<{ id: string }>()).results.map((r) => r.id))
  await env.DB.prepare('DELETE FROM seating_flags WHERE user_id = ?').bind(u.id).run()
}
