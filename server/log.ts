import { codeKey } from '../src/core/cgpa'
import { ACTIONS, branchOf, managed, type LogEntry } from '../src/core/roles'
import type { User } from './auth'
import { Fail, type Env } from './http'

export interface Done { action: keyof typeof ACTIONS & string; course?: string; branch?: string; target?: string; detail?: string }

/**
 * A change log entry. Put it straight after the change it describes, in the same
 * DB.batch: it's only written if that change altered something, and both happen or
 * neither does. Never log who wrote a review, only who approved it.
 */
export function logged(env: Env, u: User, d: Done, now: number): D1PreparedStatement {
  if (!ACTIONS[d.action]) throw new Error(`Unknown log action ${d.action}`)
  const course = codeKey(d.course ?? '')
  return env.DB.prepare('INSERT INTO log (at, email, name, action, branch, course, target, detail) SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() > 0')
    .bind(now, u.email, u.name, d.action, d.branch ?? branchOf(course) ?? '', course, (d.target ?? '').slice(0, 200), (d.detail ?? '').slice(0, 500))
}

const PAGE = 50
/** Newest first. The owner sees everything, or one branch. Presidents see their branch, plus what their reps did in shared courses. */
export async function listLog(env: Env, u: User, before: number, branch = ''): Promise<{ log: LogEntry[]; more: boolean }> {
  const branches = managed(u) ?? (branch ? [branch] : null)
  if (branches && !branches.length) throw new Fail(403, 'Only the owner and presidents can see the change log.')
  const { results } = await env.DB.prepare(`SELECT log.*, CASE WHEN action LIKE 'role.%' THEN (SELECT name FROM users u WHERE u.email = log.target) END AS who FROM log WHERE id < ?1 ${branches ? `AND (branch IN (SELECT value FROM json_each(?2)) OR email IN (SELECT email FROM roles WHERE role != 'course' AND value IN (SELECT value FROM json_each(?2))))` : ''} ORDER BY id DESC LIMIT ${PAGE}`)
    .bind(before || Number.MAX_SAFE_INTEGER, ...(branches ? [JSON.stringify(branches)] : [])).all<LogEntry>()
  return { log: results, more: results.length === PAGE }
}
