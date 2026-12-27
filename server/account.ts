import { cleanItem, type Item } from '../src/core/account'
import type { User } from './auth'
import { Fail, type Env } from './http'
import { forgetUploads } from './resources'
import { leaveRoles } from './roles'
import { forgetSeating } from './seating'

const PAGE = 200
const MOST = 3000

export async function listItems(env: Env, u: User, since: number) {
  const { results } = await env.DB.prepare('SELECT kind, id, seq, body FROM items WHERE user_id = ? AND seq > ? ORDER BY seq LIMIT ?').bind(u.id, since, PAGE).all<{ kind: Item['kind']; id: string; seq: number; body: string }>()
  return { items: results.map((r) => ({ kind: r.kind, id: r.id, body: r.body ? JSON.parse(r.body) : null })), next: results.at(-1)?.seq ?? since, more: results.length === PAGE }
}

export async function saveItems(env: Env, u: User, x: any) {
  if (!Array.isArray(x?.items) || !x.items.length || x.items.length > PAGE) throw new Fail(400, 'That request wasn’t understood.')
  const items = x.items.map((raw: unknown) => {
    const i = cleanItem(raw)
    if (!i) throw new Fail(400, 'Something in your courses or evals doesn’t look right, so it wasn’t saved to your account.')
    return { kind: i.kind, id: i.id, body: i.body ? JSON.stringify(i.body) : '' }
  })
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM items WHERE user_id = ?').bind(u.id).first<number>('n')
  if (n! + items.length > MOST) throw new Fail(413, 'Your account is full. Remove some old evals first.')
  await env.DB.prepare(`INSERT INTO items (user_id, kind, id, seq, body)
    SELECT ?1, value ->> 'kind', value ->> 'id', (SELECT COALESCE(MAX(seq), 0) FROM items WHERE user_id = ?1) + key + 1, value ->> 'body' FROM json_each(?2) WHERE true
    ON CONFLICT (user_id, kind, id) DO UPDATE SET seq = excluded.seq, body = excluded.body WHERE body != excluded.body`).bind(u.id, JSON.stringify(items)).run()
}

/** Everything we hold about them goes, and every device is signed out. Their roles are free for someone else, and reviews with their name go too. What else they posted for others stays, under their name, including uploads,
 * and so does review_passes, or deleting and rejoining would allow a second review. */
export async function deleteAccount(env: Env, u: User, now: number) {
  await leaveRoles(env, u, now)
  await forgetUploads(env, u)
  await forgetSeating(env, u)
  await env.DB.batch([
    env.DB.prepare('DELETE FROM items WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM flags WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM review_reports WHERE user_id = ?').bind(u.id),
    // Only named ones: nothing says which anonymous reviews are theirs.
    env.DB.prepare('DELETE FROM reviews WHERE author = ?').bind(u.id),
    env.DB.prepare('DELETE FROM device_courses WHERE device IN (SELECT id FROM devices WHERE user_id = ?)').bind(u.id),
    env.DB.prepare('DELETE FROM devices WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
  ])
}
