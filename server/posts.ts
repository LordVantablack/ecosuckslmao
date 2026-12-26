import { codeKey } from '../src/core/cgpa'
import { cleanEval, type Eval } from '../src/core/evals'
import type { SharedPost } from '../src/core/shared'
import type { User } from './auth'
import { Fail, type Env } from './http'
import { announceSoon, startsAt } from './notify'

const CODE = /^([A-Z]{2,5})[A-Z]\d{3}[A-Z]*(-\d)?$/
/** 'CSF213' belongs to branch 'CS'. */
export const branchOf = (key: string) => CODE.exec(key)?.[1]

export function canPost(u: User, course: string): boolean {
  return u.admin || u.grants.some((g) => (g.kind === 'course' ? g.value === course : g.value === branchOf(course)))
}

interface Row { id: string; seq: number; version: number; course: string; body: string; created_by: string; updated_at: number; deleted: number; by: string; flags: number }
const SELECT = `SELECT p.*, u.name AS by, (SELECT COUNT(*) FROM flags f WHERE f.post_id = p.id AND f.version = p.version) AS flags
  FROM posts p JOIN users u ON u.id = p.updated_by`
const PAGE = 500

const show = (r: Row, u: User): SharedPost => r.deleted
  ? { id: r.id, version: r.version, deleted: true }
  : { ...(JSON.parse(r.body) as Eval), id: r.id, version: r.version, by: r.by, at: r.updated_at, ...(canPost(u, r.course) ? { flags: r.flags } : {}) }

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
  await env.DB.prepare(`INSERT INTO posts (id, seq, version, course, body, exam, created_by, created_at, updated_by, updated_at, starts) VALUES (?1, ${NEXT}, 1, ?2, ?3, ?4, ?5, ?6, ?5, ?6, ?7)`)
    .bind(id, p.course, p.body, p.exam, u.id, now, p.starts).run().catch(clash)
  await announceSoon(env, id, 1)
  return one(env, u, id)
}

/** `version` is the one the person was looking at, so two editors can't silently undo each other. */
async function change(env: Env, u: User, old: Row, version: unknown, set: string, values: unknown[], now: number) {
  const stale = () => new Fail(409, 'Someone else just changed this. Check the new version first.')
  if (version !== old.version) throw stale()
  const [, done] = await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO post_history SELECT id, version, body, updated_by, updated_at FROM posts WHERE id = ? AND version = ?').bind(old.id, version),
    env.DB.prepare(`UPDATE posts SET ${set}, seq = ${NEXT}, version = version + 1, updated_by = ?, updated_at = ? WHERE id = ? AND version = ? AND deleted = 0`).bind(...values, u.id, now, old.id, version),
  ]).catch(clash)
  if (!done!.meta.changes) throw stale()
  await announceSoon(env, old.id, old.version + 1)
}

export async function editPost(env: Env, u: User, id: string, x: any, now: number) {
  const old = await find(env, id)
  if (!canPost(u, old.course)) throw new Fail(403, 'You can’t change this post.')
  const p = read(x, id, u)
  await change(env, u, old, x.version, 'course = ?, body = ?, exam = ?, starts = ?', [p.course, p.body, p.exam, p.starts], now)
  return one(env, u, id)
}

export async function removePost(env: Env, u: User, id: string, version: unknown, now: number) {
  const old = await find(env, id)
  if (!canPost(u, old.course)) throw new Fail(403, 'You can’t remove this post.')
  await change(env, u, old, version, 'deleted = 1', [], now)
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
