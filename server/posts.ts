import { codeKey } from '../src/core/cgpa'
import { cleanEval, isSame, nameOf, timeText, type Eval } from '../src/core/evals'
import { branchOf, canPost, postsAs } from '../src/core/roles'
import type { SharedPost } from '../src/core/shared'
import type { User } from './auth'
import { Fail, type Env } from './http'
import { logged, type Done } from './log'
import { announceSoon, startsAt } from './notify'

interface Row { id: string; seq: number; version: number; course: string; body: string; created_by: string; updated_at: number; deleted: number; by: string; roles: string; flags: number }
const SELECT = `SELECT p.*, u.name AS by, (SELECT json_group_array(json_object('role', r.role, 'value', r.value)) FROM roles r WHERE r.email = u.email) AS roles, (SELECT COUNT(*) FROM flags f WHERE f.post_id = p.id AND f.version = p.version) AS flags
  FROM posts p JOIN users u ON u.id = p.updated_by`
const PAGE = 250

const show = (r: Row, u: User): SharedPost => r.deleted
  ? { id: r.id, version: r.version, deleted: true }
  : { ...(JSON.parse(r.body) as Eval), id: r.id, version: r.version, by: postsAs(JSON.parse(r.roles), r.course) ?? r.by, at: r.updated_at, ...(canPost(u, r.course) ? { flags: r.flags } : {}) }

/** Everything changed since `since`. The phone picks out its own courses, so the server never learns who takes what. */
export async function listPosts(env: Env, u: User, since: number) {
  const { results } = await env.DB.prepare(`${SELECT} WHERE p.seq > ? ORDER BY p.seq LIMIT ${PAGE}`).bind(since).all<Row>()
  return { posts: results.map((r) => show(r, u)), next: results.at(-1)?.seq ?? since, more: results.length === PAGE }
}

/** Checks a post the same way the app checks its own evals, and that this person may post it. */
function read(x: any, id: string, u: User) {
  const e = cleanEval({ ...x, id })
  const course = codeKey(e?.code ?? '')
  if (!e || e.kind === 'Reminder' || !branchOf(course)) throw new Fail(400, 'Something in this post is missing or doesn’t look right.')
  if (!canPost(u, course)) throw new Fail(403, `You can’t post for ${e.code}.`)
  if (e.exam && !e.exam.startsWith(`${course}:${e.kind}:`)) throw new Fail(400, 'That exam belongs to a different course.')
  const { id: _, alerts: __, exam, ...body } = e // alerts are each student's own choice
  return { course, starts: startsAt(e), exam: exam ?? null, body: JSON.stringify({ ...body, alerts: [], ...(exam ? { exam } : {}) }) }
}

const facts = (e: Eval) => [e.date, timeText(e), e.place].filter(Boolean).join(', ')
const FIELDS = { code: 'course', kind: 'type', title: 'name', date: 'date', start: 'start', end: 'end', place: 'place', note: 'notes', link: 'notice link', seatLink: 'seating link' } as const
/** "place: LT1 → LT2", for the log. */
function difference(a: Eval, b: Eval): string {
  return (Object.keys(FIELDS) as (keyof typeof FIELDS)[]).filter((k) => a[k] !== b[k])
    .map((k) => `${FIELDS[k]}: ${(a[k] || 'none').slice(0, 80)} → ${(b[k] || 'none').slice(0, 80)}`).join('; ')
}

const NEXT = '(SELECT COALESCE(MAX(seq), 0) + 1 FROM posts)'
const one = async (env: Env, u: User, id: string) => show((await env.DB.prepare(`${SELECT} WHERE p.id = ?`).bind(id).first<Row>())!, u)
async function find(env: Env, id: string) {
  const r = await env.DB.prepare(`${SELECT} WHERE p.id = ? AND p.deleted = 0`).bind(id).first<Row>()
  if (!r) throw new Fail(404, 'That post has been removed.')
  return r
}
const clash = (err: unknown): never => {
  if (String(err).includes('UNIQUE') && String(err).includes('posts.exam')) throw new Fail(409, 'Someone has already added details for this exam. Edit theirs instead.')
  throw err
}

export async function addPost(env: Env, u: User, x: any, now: number) {
  const id = crypto.randomUUID()
  const p = read(x, id, u)
  const e = JSON.parse(p.body) as Eval
  // Two people can post the same quiz from two phones. The app then fetches the first one and offers to open it.
  const there = p.exam ? [] : (await env.DB.prepare('SELECT body FROM posts WHERE deleted = 0 AND starts >= ?1 AND starts < ?1 + 86400000 AND course = ?2').bind(startsAt({ ...e, start: '' }), p.course).all<{ body: string }>()).results
  if (there.some((r) => isSame(e, JSON.parse(r.body)))) throw new Fail(409, 'Someone has already posted this one.')
  await env.DB.batch([env.DB.prepare(`INSERT INTO posts (id, seq, version, course, body, exam, created_by, created_at, updated_by, updated_at, starts) VALUES (?1, ${NEXT}, 1, ?2, ?3, ?4, ?5, ?6, ?5, ?6, ?7)`)
    .bind(id, p.course, p.body, p.exam, u.id, now, p.starts),
    logged(env, u, { action: 'eval.add', course: p.course, target: nameOf(e), detail: facts(e) }, now)]).catch(clash)
  await announceSoon(env, id, 1)
  return one(env, u, id)
}

/** `version` is the one the person was looking at, so two editors can't silently undo each other. */
async function change(env: Env, u: User, old: Row, version: unknown, set: string, values: unknown[], done: Done, now: number) {
  const stale = () => new Fail(409, 'Someone else just changed this. Check the new version first.')
  if (version !== old.version) throw stale()
  const [, changed] = await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO post_history SELECT id, version, body, updated_by, updated_at FROM posts WHERE id = ? AND version = ?').bind(old.id, version),
    env.DB.prepare(`UPDATE posts SET ${set}, seq = ${NEXT}, version = version + 1, updated_by = ?, updated_at = ? WHERE id = ? AND version = ? AND deleted = 0`).bind(...values, u.id, now, old.id, version),
    logged(env, u, done, now),
  ]).catch(clash)
  if (!changed!.meta.changes) throw stale()
  await announceSoon(env, old.id, old.version + 1)
}

export async function editPost(env: Env, u: User, id: string, x: any, now: number) {
  const old = await find(env, id)
  if (!canPost(u, old.course)) throw new Fail(403, 'You can’t change this post.')
  const p = read(x, id, u)
  const was = JSON.parse(old.body) as Eval
  await change(env, u, old, x.version, 'course = ?, body = ?, exam = ?, starts = ?', [p.course, p.body, p.exam, p.starts], { action: 'eval.edit', course: p.course, target: nameOf(was), detail: difference(was, JSON.parse(p.body)) }, now)
  return one(env, u, id)
}

export async function removePost(env: Env, u: User, id: string, version: unknown, now: number) {
  const old = await find(env, id)
  if (!canPost(u, old.course)) throw new Fail(403, 'You can’t remove this post.')
  await change(env, u, old, version, 'deleted = 1', [], { action: 'eval.remove', course: old.course, target: nameOf(JSON.parse(old.body)), detail: facts(JSON.parse(old.body)) }, now)
}

/** One flag per student per post. */
export async function flagPost(env: Env, u: User, id: string, reason: unknown, now: number) {
  if (typeof reason !== 'string' || !reason.trim() || reason.length > 300) throw new Fail(400, 'Say what’s wrong, in under 300 characters.')
  const p = await find(env, id)
  await env.DB.prepare('INSERT INTO flags (post_id, user_id, version, reason, created_at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT DO UPDATE SET version = ?3, reason = ?4, created_at = ?5')
    .bind(id, u.id, p.version, reason.trim(), now).run()
}

/** Reasons only, never who flagged it. */
export async function listFlags(env: Env, u: User, id: string) {
  const p = await find(env, id)
  if (!canPost(u, p.course)) throw new Fail(403, 'Only people who can edit this post see its flags.')
  const { results } = await env.DB.prepare('SELECT reason, created_at AS at FROM flags WHERE post_id = ? AND version = ? ORDER BY created_at DESC LIMIT 100').bind(id, p.version).all()
  return results
}
