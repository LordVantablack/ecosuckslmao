import { codeKey } from '../src/core/cgpa'
import { cleanScheme, termOf, type Scheme } from '../src/core/scheme'
import { branchOf, canPost } from '../src/core/roles'
import type { User } from './auth'
import { Fail, type Env } from './http'
import { logged } from './log'
import { announceAverages } from './notify'

interface Row { course: string; term: string; seq: number; version: number; body: string; updated_at: number; deleted: number; by: string }
const SELECT = 'SELECT s.*, u.name AS by FROM schemes s JOIN users u ON u.id = s.updated_by'
const NEXT = '(SELECT COALESCE(MAX(seq), 0) + 1 FROM schemes)'
const PAGE = 100
const thisTerm = (now: number) => termOf(new Date(now + 5.5 * 3600000).toISOString().slice(0, 10))

const show = (r: Row) => r.deleted
  ? { course: r.course, term: r.term, version: r.version, deleted: true }
  : { ...(JSON.parse(r.body) as Scheme), course: r.course, term: r.term, version: r.version, by: r.by, at: r.updated_at }

/** This semester's schemes changed since `since`. Phones drop any from other terms. */
export async function listSchemes(env: Env, since: number, now: number) {
  const term = thisTerm(now)
  const { results } = await env.DB.prepare(`${SELECT} WHERE s.seq > ? AND s.term = ? ORDER BY s.seq LIMIT ${PAGE}`).bind(since, term).all<Row>()
  return { term, schemes: results.map(show), next: results.at(-1)?.seq ?? since, more: results.length === PAGE }
}

/** `version` is the one they started from: 0 if the course had none. */
export async function saveScheme(env: Env, u: User, code: string, x: any, now: number, deleted = false) {
  const course = codeKey(code)
  const term = thisTerm(now)
  if (!branchOf(course)) throw new Fail(400, 'That course code doesn’t look right.')
  if (!canPost(u, course)) throw new Fail(403, 'You can’t share marks for this course.')
  const s = deleted ? null : cleanScheme(x)
  if (!deleted && !s) throw new Fail(400, 'The parts have to add up to 100% before you can share them.')
  const stale = () => new Fail(409, 'Someone else just changed this. Check the new version first.')
  const old = await env.DB.prepare('SELECT version, deleted FROM schemes WHERE course = ? AND term = ?').bind(course, term).first<{ version: number; deleted: number }>()
  // After a removal, sharing starts again from 0.
  if (x?.version !== (old && !old.deleted ? old.version : 0) || (deleted && (!old || old.deleted))) throw stale()
  if (!old) {
    const [r] = await env.DB.batch([
      env.DB.prepare(`INSERT OR IGNORE INTO schemes (course, term, seq, version, body, updated_by, updated_at) VALUES (?, ?, ${NEXT}, 1, ?, ?, ?)`).bind(course, term, JSON.stringify(s), u.id, now),
      logged(env, u, { action: 'scheme.share', course, target: course }, now),
    ])
    if (!r!.meta.changes) throw stale()
  } else {
    const [, r] = await env.DB.batch([
      env.DB.prepare('INSERT OR IGNORE INTO scheme_history SELECT course, term, version, body, updated_by, updated_at FROM schemes WHERE course = ? AND term = ? AND version = ?').bind(course, term, old.version),
      env.DB.prepare(`UPDATE schemes SET body = COALESCE(?, body), deleted = ?, seq = ${NEXT}, version = version + 1, updated_by = ?, updated_at = ? WHERE course = ? AND term = ? AND version = ?`).bind(s && JSON.stringify(s), +deleted, u.id, now, course, term, old.version),
      logged(env, u, { action: deleted ? 'scheme.remove' : old.deleted ? 'scheme.share' : 'scheme.edit', course, target: course }, now),
    ])
    if (!r!.meta.changes) throw stale()
  }
  const row = (await env.DB.prepare(`${SELECT} WHERE s.course = ? AND s.term = ?`).bind(course, term).first<Row>())!
  if (s?.parts.some((p) => p.items.some((i) => i.average !== null))) await announceAverages(env, course, code.trim().toUpperCase(), term, row.version)
  return show(row)
}
