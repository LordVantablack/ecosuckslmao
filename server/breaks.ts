import { badDays, cleanDays, daysText, type Days, type SharedBreak } from '../src/core/breaks'
import type { User } from './auth'
import { Fail, type Env } from './http'
import { logged } from './log'

const MOST = 100

/** All of them, since there are only a few a year. */
export async function listBreaks(env: Env): Promise<SharedBreak[]> {
  return (await env.DB.prepare('SELECT id, version, name, first, last FROM breaks ORDER BY first, id').all<SharedBreak>()).results
}

function mayChange(u: User) {
  if (!u.admin) throw new Fail(403, 'Only the owner can set days with no classes for everyone.')
}
function read(x: any): Days {
  const d = cleanDays(x)
  if (!d) throw new Fail(400, badDays(x ?? {}) || 'Give it a name under 60 characters.')
  return d
}
async function find(env: Env, id: string, version: unknown): Promise<SharedBreak> {
  const b = await env.DB.prepare('SELECT id, version, name, first, last FROM breaks WHERE id = ?').bind(id).first<SharedBreak>()
  if (!b) throw new Fail(409, 'Those days have already been removed.')
  if (b.version !== version) throw stale()
  return b
}
const stale = () => new Fail(409, 'These days were just changed somewhere else. Check the new dates first.')
const nameOf = (d: Days) => d.name || 'No classes'

export async function addBreak(env: Env, u: User, x: any, now: number): Promise<SharedBreak> {
  mayChange(u)
  const b = { id: crypto.randomUUID(), version: 1, ...read(x) }
  if ((await env.DB.prepare('SELECT COUNT(*) AS n FROM breaks').first<number>('n'))! >= MOST) throw new Fail(413, 'There are too many of these. Remove some old ones first.')
  await env.DB.batch([
    env.DB.prepare('INSERT INTO breaks (id, version, name, first, last) VALUES (?, ?, ?, ?, ?)').bind(b.id, b.version, b.name, b.first, b.last),
    logged(env, u, { action: 'break.add', target: nameOf(b), detail: daysText(b) }, now),
  ])
  return b
}

/** `version` is the one the owner was looking at, so two devices can't silently undo each other. */
export async function editBreak(env: Env, u: User, id: string, x: any, now: number): Promise<SharedBreak> {
  mayChange(u)
  const d = read(x)
  const old = await find(env, id, x.version)
  // The same days in another year read the same in words.
  const [was, is] = daysText(old) === daysText(d) ? [`${old.first} to ${old.last}`, `${d.first} to ${d.last}`] : [daysText(old), daysText(d)]
  const detail = [old.name !== d.name && `name: ${nameOf(old)} → ${nameOf(d)}`, (old.first !== d.first || old.last !== d.last) && `${was} → ${is}`].filter(Boolean).join('; ')
  if (!detail) return old
  const [changed] = await env.DB.batch([
    env.DB.prepare('UPDATE breaks SET name = ?, first = ?, last = ?, version = version + 1 WHERE id = ? AND version = ?').bind(d.name, d.first, d.last, id, old.version),
    logged(env, u, { action: 'break.edit', target: nameOf(d), detail }, now),
  ])
  if (!changed!.meta.changes) throw stale()
  return { id, version: old.version + 1, ...d }
}

export async function removeBreak(env: Env, u: User, id: string, version: unknown, now: number) {
  mayChange(u)
  const old = await find(env, id, version)
  const [gone] = await env.DB.batch([
    env.DB.prepare('DELETE FROM breaks WHERE id = ? AND version = ?').bind(id, old.version),
    logged(env, u, { action: 'break.remove', target: nameOf(old), detail: daysText(old) }, now),
  ])
  if (!gone!.meta.changes) throw stale()
}
