import { cleanItem, type Item } from '../src/core/account'
import { codeKey } from '../src/core/cgpa'
import type { User } from './auth'
import { Fail, type Env } from './http'
import { ownTimes } from './notify'
import { forgetUploads } from './resources'
import { leaveRoles } from './roles'
import { forgetSeating } from './seating'

const PAGE = 200
const MOST = 3000
/** A new course that's here already under another id, because two devices added it at once. ?1 is the person and ?2 what they sent. */
const DOUBLED = `EXISTS (SELECT 1 FROM items o JOIN json_each(?2) n ON n.value ->> 'twin' = upper(replace(o.body ->> 'code', ' ', '')) || ' ' || (o.body ->> 'sem')
  WHERE o.user_id = ?1 AND o.kind = 'course' AND o.body != '' AND o.id != n.value ->> 'id'
    AND NOT EXISTS (SELECT 1 FROM json_each(?2) g WHERE g.value ->> 'kind' = 'course' AND g.value ->> 'id' = o.id)
    AND NOT EXISTS (SELECT 1 FROM items m WHERE m.user_id = ?1 AND m.kind = 'course' AND m.id = n.value ->> 'id' AND m.body != ''))`
interface Saved { kind: Item['kind']; id: string; body: string; times: [number, string][]; /** a course's code and semester, which nobody has twice */ twin?: string }

export async function listItems(env: Env, u: User, since: number) {
  const { results } = await env.DB.prepare('SELECT kind, id, seq, body FROM items WHERE user_id = ? AND seq > ? ORDER BY seq LIMIT ?').bind(u.id, since, PAGE).all<{ kind: Item['kind']; id: string; seq: number; body: string }>()
  return { items: results.map((r) => ({ kind: r.kind, id: r.id, body: r.body ? JSON.parse(r.body) : null })), next: results.at(-1)?.seq ?? since, more: results.length === PAGE }
}

export async function saveItems(env: Env, u: User, x: any, now: number) {
  if (!Array.isArray(x?.items) || !x.items.length || x.items.length > PAGE) throw new Fail(400, 'That request wasn’t understood.')
  const items = x.items.map((raw: unknown) => {
    const i = cleanItem(raw)
    if (!i) throw new Fail(400, 'Something in your courses or evals doesn’t look right, so it wasn’t saved to your account.')
    return { kind: i.kind, id: i.id, body: i.body ? JSON.stringify(i.body) : '', ...(i.kind === 'course' && i.body && codeKey(i.body.code) ? { twin: `${codeKey(i.body.code)} ${i.body.sem}` } : {}), times: i.kind === 'eval' && i.body ? ownTimes({ ...i.body, id: i.id }, now) : [] }
  })
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM items WHERE user_id = ?').bind(u.id).first<number>('n')
  if (n! + items.length > MOST) throw new Fail(413, 'Your account is full. Remove some old evals first.')
  const evals = items.filter((i: Saved) => i.kind === 'eval')
  const times = evals.flatMap((i: Saved) => i.times.map(([at, text]) => ({ id: i.id, at, text })))
  const save = env.DB.prepare(`INSERT INTO items (user_id, kind, id, seq, body)
    SELECT ?1, value ->> 'kind', value ->> 'id', (SELECT COALESCE(MAX(seq), 0) FROM items WHERE user_id = ?1) + key + 1, value ->> 'body' FROM json_each(?2) WHERE NOT (${DOUBLED})
    ON CONFLICT (user_id, kind, id) DO UPDATE SET seq = excluded.seq, body = excluded.body WHERE body != excluded.body`).bind(u.id, JSON.stringify(items.map(({ times: _, ...i }: Saved) => i)))
  const [, twins] = await env.DB.batch<{ n: number }>([save, env.DB.prepare(`SELECT ${DOUBLED} AS n`).bind(u.id, JSON.stringify(items.map(({ times: _, ...i }: Saved) => i))),
    ...(evals.length ? [env.DB.prepare('DELETE FROM own_alerts WHERE user_id = ? AND id IN (SELECT value FROM json_each(?))').bind(u.id, JSON.stringify(evals.map((i: Saved) => i.id)))] : []),
    ...(times.length ? [env.DB.prepare("INSERT OR REPLACE INTO own_alerts SELECT ?, value ->> 'id', value ->> 'at', value ->> 'text' FROM json_each(?)").bind(u.id, JSON.stringify(times))] : []),
  ])
  if (twins!.results[0]!.n) throw new Fail(409, 'Another device just added the same course. Trying again.')
}

/** Everything we hold about them goes, and every device is signed out. Their roles are free for someone else, and reviews with their name go too. What else they posted for others stays, under their name, including uploads,
 * and so does review_passes, or deleting and rejoining would allow a second review. */
export async function deleteAccount(env: Env, u: User, now: number) {
  await leaveRoles(env, u, now)
  await forgetUploads(env, u)
  await forgetSeating(env, u)
  await env.DB.batch([
    env.DB.prepare('DELETE FROM items WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM own_alerts WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM flags WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM review_reports WHERE user_id = ?').bind(u.id),
    // Only named ones: nothing says which anonymous reviews are theirs.
    env.DB.prepare('DELETE FROM reviews WHERE author = ?').bind(u.id),
    env.DB.prepare('DELETE FROM device_courses WHERE device IN (SELECT id FROM devices WHERE user_id = ?)').bind(u.id),
    env.DB.prepare('DELETE FROM devices WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
    // The name and mail go too, unless something they posted for others still shows them. Signing in again puts them back.
    env.DB.prepare(`UPDATE users SET name = '', email = id WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM posts WHERE created_by = ?1 OR updated_by = ?1)
      AND NOT EXISTS (SELECT 1 FROM post_history WHERE updated_by = ?1) AND NOT EXISTS (SELECT 1 FROM schemes WHERE updated_by = ?1) AND NOT EXISTS (SELECT 1 FROM scheme_history WHERE updated_by = ?1)
      AND NOT EXISTS (SELECT 1 FROM resources WHERE created_by = ?1 AND state = 'live')`).bind(u.id),
  ])
}
