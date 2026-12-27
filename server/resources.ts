import { MAX_FILE, SKETCH, canManage, cleanDetails, cleanLink, cleanTerms, label, linkKey, pdfProblem, sizeText, spaced, whenOf, type Details, type Handled, type Resource, type ResourceChange, type State } from '../src/core/resources'
import { canManageUploads } from '../src/core/roles'
import type { User } from './auth'
import { Fail, type Env } from './http'
import { logged } from './log'

/** Cloudflare gives 10 GB free, so uploads stop before it. FILE_LIMIT_MB can lower this. */
const LIMIT = 9_500_000_000
export const storageLimit = (env: Env) => Math.min(LIMIT, (Number(env.FILE_LIMIT_MB) || Infinity) * 1e6)
/** Bytes held in R2, seating plans included. */
export const STORED = '((SELECT COALESCE(SUM(size), 0) FROM resources) + (SELECT COALESCE(SUM(size), 0) FROM seating))'
const HOUR = 3600000
const DAY = 24 * HOUR
/** The most one person can have here, so nobody can fill it alone. The owner has no limit. */
const EACH = 300_000_000
/** A file that was taken down can be put back for this long. Then it's deleted for good. */
const KEEP = 30 * DAY
const PAGE = 250

interface Row { id: string; seq: number | null; version: number; state: State | 'sending'; body: string; same: string; sha: string | null; terms: string; url: string | null; size: number; pages: number | null; created_by: string; created_at: number; updated_at: number; reason: string; by: string; flags: number }
const SELECT = `SELECT r.*, u.name AS by, (SELECT COUNT(*) FROM resource_flags f WHERE f.resource = r.id) AS flags FROM resources r JOIN users u ON u.id = r.created_by`
const NEXT = '(SELECT COALESCE(MAX(seq), 0) + 1 FROM resources)'

const details = (r: Row): Details => JSON.parse(r.body)
function show(r: Row, u: User): Resource {
  const d = details(r)
  return { ...d, id: r.id, version: r.version, at: r.created_at, ...(r.url ? { url: r.url } : { size: r.size }), ...(r.pages ? { pages: r.pages } : {}), ...(r.terms ? { terms: r.terms } : {}), ...(canManage(u, d) ? { flags: r.flags, by: r.by } : {}) }
}
const handled = (r: Row, u: User): Handled => ({ ...show(r, u), state: r.state as State, reason: r.reason, mine: r.created_by === u.id })
const named = (d: Details) => `${d.courses.map(spaced).join(', ')} ${label(d)}, ${whenOf(d)}`
/** Uploading and taking back your own aren't logged, only what someone does to another person's. It goes under a course they look after. */
const note = (env: Env, u: User, action: string, d: Details, now: number, detail = '') =>
  logged(env, u, { action, course: d.courses.find((c) => canManageUploads(u, c)) ?? d.courses[0]!, target: named(d), detail }, now)

async function find(env: Env, id: string) {
  const r = await env.DB.prepare(`${SELECT} WHERE r.id = ? AND r.state != 'sending'`).bind(id).first<Row>()
  if (!r) throw new Fail(404, 'That’s no longer here.')
  return r
}
const stale = () => new Fail(409, 'Someone else just changed this. Check it again first.')

/** Every public one changed since `since`. The phone does the searching, so the server isn't told what anyone looks for. */
export async function listResources(env: Env, u: User, since: number) {
  const { results } = await env.DB.prepare(`${SELECT} WHERE r.seq > ? ORDER BY r.seq LIMIT ${PAGE}`).bind(since).all<Row>()
  return { resources: results.map((r): ResourceChange => (r.state === 'live' ? show(r, u) : { id: r.id, deleted: true })), next: results.at(-1)?.seq ?? since, more: results.length === PAGE }
}

/** What this person has to deal with, and what happened to their own uploads. */
export async function listHandled(env: Env, u: User) {
  const manages = u.admin || u.roles.length > 0
  const [mine, reported, gone] = await env.DB.batch<Row>([
    env.DB.prepare(`${SELECT} WHERE r.created_by = ? AND r.state != 'sending' AND (r.size > 0 OR r.url IS NOT NULL OR r.reason != '') ORDER BY r.created_at DESC LIMIT 200`).bind(u.id),
    env.DB.prepare(`${SELECT} WHERE ? AND +r.state = 'live' AND r.id IN (SELECT resource FROM resource_flags) LIMIT 300`).bind(+manages),
    env.DB.prepare(`${SELECT} WHERE ? AND r.state = 'removed' AND (r.size > 0 OR r.url IS NOT NULL) ORDER BY r.updated_at DESC LIMIT 100`).bind(+manages),
  ])
  const yours = (l: typeof mine) => l!.results.filter((r) => canManage(u, details(r))).map((r) => handled(r, u))
  return { mine: mine!.results.map((r) => handled(r, u)), reported: yours(reported), gone: yours(gone) }
}

function read(x: any, now: number): Details {
  const d = cleanDetails(x, new Date(now))
  if (typeof d === 'string') throw new Fail(400, d)
  return d
}

/**
 * Step one of an upload: the details, and for a file its size and hash. Repeats are caught here, before anything is sent.
 * A link is finished at this point. A file then goes to sendFile.
 */
export async function addResource(env: Env, u: User, x: any, now: number) {
  const d = read(x, now)
  const link = x.url === undefined ? null : cleanLink(x.url)
  if (x.url !== undefined && !link) throw new Fail(400, 'That link doesn’t look right.')
  const f = x.file
  if (!link && (!/^[\da-f]{64}$/.test(f?.sha) || !Number.isInteger(f?.size) || f.size < 1)) throw new Fail(400, 'Add a PDF, photos or a link.')
  if (!link && f.size > MAX_FILE) throw new Fail(413, `That’s over ${MAX_FILE / 1048576} MB. Share it as a link instead.`)
  const parts: number[] = !link && Array.isArray(f.sketch) && f.sketch.length === SKETCH && f.sketch.every((n: unknown, k: number) => Number.isInteger(n) && Math.floor((n as number) / 2 ** 32) === k) ? f.sketch : []
  if (!link && f.from !== undefined && !/^[\da-f]{64}$/.test(f.from)) throw new Fail(400, 'That file wasn’t read properly. Choose it again.')
  const pages = !link && Number.isInteger(f.pages) && f.pages > 0 && f.pages < 10000 ? (f.pages as number) : null
  const sha: string | null = link ? null : f.sha
  const same: string = link ? `link:${linkKey(link)}` : f.from ?? f.sha

  await sweep(env, now, same, u.id)
  const twin = await env.DB.prepare(`${SELECT} WHERE (r.same IN (?1, ?2) OR r.sha IN (?1, ?2)) AND r.state IN ('sending', 'live')`).bind(same, sha ?? same).first<Row>()
  if (twin) throw repeat(twin)
  // Otherwise anyone could undo a takedown by sending it again.
  const down = await env.DB.prepare(`${SELECT} WHERE (r.same IN (?1, ?2) OR r.sha IN (?1, ?2)) AND r.state = 'removed' AND r.reason != '' LIMIT 1`).bind(same, sha ?? same).first<Row>()
  if (down && !canManage(u, details(down))) throw new Fail(409, `This was taken down before: ${down.reason}. If that’s wrong, ask whoever looks after ${spaced(details(down).courses[0]!)} to put it back.`)
  // Not proof: a handout barely changes from year to year. So this only asks, and expects a perfect match across years.
  if (parts.length && x.different !== true) {
    const { results } = await env.DB.prepare(`SELECT r.*, COUNT(*) AS hits FROM resource_sketch s JOIN resources r ON r.id = s.resource WHERE s.part IN (${parts.map(() => '?')}) AND r.state = 'live' GROUP BY r.id HAVING hits >= 12 ORDER BY hits DESC LIMIT 10`).bind(...parts).all<Row & { hits: number }>()
    const alike = results.find((r) => r.hits === SKETCH || details(r).year === d.year)
    if (alike) throw new Fail(409, `This says nearly the same as something already here: ${named(details(alike))}.`, { alike: true, there: alike.id })
  }

  const trusted = d.courses.every((c) => canManageUploads(u, c))
  const n = (await env.DB.prepare(`SELECT COALESCE(SUM(created_at > ?2), 0) AS today, COALESCE(SUM(size), 0) AS held FROM resources WHERE created_by = ?1`).bind(u.id, now - DAY).first<{ today: number; held: number }>())!
  if (n.today >= (trusted ? 300 : 30)) throw new Fail(429, 'That’s a lot for one day. Send the rest tomorrow.')
  const each = u.admin ? LIMIT : EACH
  if (!link && n.held + f.size > each) throw new Fail(507, `You’ve used ${sizeText(n.held)} of your ${sizeText(each)}. Take back an old upload, or share this as a link.`)

  const id = crypto.randomUUID()
  const state = link ? 'live' : 'sending'
  const limit = storageLimit(env)
  const add = env.DB.prepare(`INSERT INTO resources (id, seq, state, body, same, sha, url, size, pages, created_by, created_at, updated_at, terms)
    SELECT ?1, ${state === 'live' ? NEXT : 'NULL'}, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, ?12 WHERE ?7 = 0 OR (${STORED} + ?7 <= ?11 AND (SELECT COALESCE(SUM(size), 0) FROM resources WHERE created_by = ?9) + ?7 <= ?13)`)
    .bind(id, state, JSON.stringify(d), same, sha, link?.href ?? null, link ? 0 : f.size, pages, u.id, now, limit, link ? '' : cleanTerms(f.terms), each)
  const done = await add.run().catch(async (e) => {
    if (String(e).includes('UNIQUE') && String(e).includes('resources.same')) throw repeat(await env.DB.prepare(`${SELECT} WHERE r.same = ? AND r.state IN ('sending', 'live')`).bind(same).first<Row>())
    throw e
  })
  if (done.meta.changes && parts.length) await env.DB.prepare(`INSERT INTO resource_sketch (part, resource) VALUES ${parts.map((_, i) => `(?${i + 2}, ?1)`)}`).bind(id, ...parts).run()
  if (!done.meta.changes) throw new Fail(507, 'Storage is full, so new files are off for now. You can still share a link.')
  return link ? handled(await find(env, id), u) : { id }
}
function repeat(r: Row | null) {
  if (!r || r.state === 'sending') return new Fail(409, 'Someone is uploading this right now.')
  return new Fail(409, `Already here: ${named(details(r))}.`, { there: r.id })
}

/** Step two: the bytes. R2 refuses them if they don't match the hash from step one. */
export async function sendFile(env: Env, u: User, id: string, req: Request, now: number) {
  const r = await env.DB.prepare(`${SELECT} WHERE r.id = ? AND r.state = 'sending' AND r.created_by = ?`).bind(id, u.id).first<Row>()
  if (!r) throw new Fail(404, 'That upload took too long. Try it again.')
  if (Number(req.headers.get('content-length')) !== r.size) throw new Fail(400, 'That file changed while it was being sent. Choose it again.')
  const bytes = new Uint8Array(await req.arrayBuffer())
  const wrong = bytes.length !== r.size ? 'Only part of that file arrived. Try again.' : pdfProblem(bytes)
  if (wrong) { await drop(env, [id]); throw new Fail(400, wrong) }
  try {
    await env.FILES.put(id, bytes, { sha256: r.sha!, httpMetadata: { contentType: 'application/pdf' } })
  } catch (e) {
    console.error(e)
    await drop(env, [id])
    throw new Fail(400, 'That file didn’t arrive in one piece. Try again.')
  }
  const done = await env.DB.prepare(`UPDATE resources SET state = 'live', seq = ${NEXT}, updated_at = ? WHERE id = ? AND state = 'sending'`).bind(now, id).run()
  if (!done.meta.changes) { await env.FILES.delete(id); throw new Fail(404, 'That upload took too long. Try it again.') }
  return handled(await find(env, id), u)
}

/** Anyone signed in can open a public one. One that's been taken down is only for whoever sent it and whoever can put it back. */
export async function openFile(env: Env, u: User, id: string): Promise<Response> {
  const r = await find(env, id)
  if (r.state !== 'live' && r.created_by !== u.id && !canManage(u, details(r))) throw new Fail(404, 'That’s no longer here.')
  const o = r.url ? null : await env.FILES.get(id)
  if (!o) throw new Fail(404, 'That file has been deleted.')
  const name = named(details(r)).replace(/[^\w ,.-]+/g, ' ').replace(/\s+/g, ' ').slice(0, 120)
  return new Response(o.body, {
    headers: {
      'content-type': 'application/pdf', 'content-length': String(o.size), 'content-disposition': `inline; filename="${name}.pdf"`,
      'x-content-type-options': 'nosniff', 'cache-control': r.state === 'live' ? 'private, max-age=86400' : 'no-store',
    },
  })
}

export async function editResource(env: Env, u: User, id: string, x: any, now: number) {
  const r = await find(env, id)
  const old = details(r)
  const d = read(x, now)
  if (!canManage(u, old) || !canManage(u, d)) throw new Fail(403, 'You can’t change this one.')
  if (x.version !== r.version) throw stale()
  const [done] = await env.DB.batch([
    env.DB.prepare(`UPDATE resources SET body = ?, version = version + 1, seq = ${NEXT} WHERE id = ? AND version = ?`).bind(JSON.stringify(d), id, r.version),
    note(env, u, 'resource.edit', old, now, `Now ${named(d)}`),
  ])
  if (!done!.meta.changes) throw stale()
  return handled(await find(env, id), u)
}

const MOVES: Record<string, { to: State; action: string; why?: boolean }> = {
  'live removed': { to: 'removed', action: 'resource.remove', why: true },
  'live live': { to: 'live', action: 'resource.keep' }, // the reports were wrong
  'removed live': { to: 'live', action: 'resource.restore', why: true },
}
/** Take down, put back, or clear reports. */
export async function decideResource(env: Env, u: User, id: string, x: any, now: number) {
  const r = await find(env, id)
  const d = details(r)
  if (!canManage(u, d)) throw new Fail(403, 'You can’t decide on this one.')
  const move = MOVES[`${r.state} ${x?.state}`]
  if (!move || x.version !== r.version) throw stale()
  const reason = move.why ? String(x.reason ?? '').trim() : ''
  if (move.why && (!reason || reason.length > 200)) throw new Fail(400, 'Say why, in under 200 characters.')
  if (!r.url && !r.size) throw new Fail(410, 'That file has been deleted for good.')
  const [done] = await env.DB.batch([
    env.DB.prepare(`UPDATE resources SET state = ?, reason = ?, version = version + 1, updated_at = ?, seq = ${NEXT} WHERE id = ? AND version = ?`).bind(move.to, move.to === 'removed' ? reason : '', now, id, r.version),
    note(env, u, move.action, d, now, reason),
    env.DB.prepare('DELETE FROM resource_flags WHERE resource = ?').bind(id),
  ]).catch((e) => { throw String(e).includes('resources.same') ? new Fail(409, 'The same thing has been added again since, so this can’t go back.') : e })
  if (!done!.meta.changes) throw stale()
  return handled(await find(env, id), u)
}

/** Someone taking back their own. It's gone for good. The row stays, emptied, so phones that already have it drop it. */
export async function withdraw(env: Env, u: User, id: string, now: number) {
  const r = await find(env, id)
  if (r.created_by !== u.id || r.state !== 'live') throw new Fail(403, 'You can only take back your own uploads.')
  const [done] = await env.DB.batch([
    env.DB.prepare(`UPDATE resources SET ${EMPTY}, state = 'removed', reason = '', version = version + 1, updated_at = ?, seq = ${NEXT} WHERE id = ? AND version = ?`).bind(now, id, r.version),
    env.DB.prepare('DELETE FROM resource_flags WHERE resource = ?').bind(id),
  ])
  if (!done!.meta.changes) throw stale()
  await env.FILES.delete(id)
}
const EMPTY = "size = 0, url = NULL, terms = ''"

export async function flagResource(env: Env, u: User, id: string, reason: unknown, now: number) {
  if (typeof reason !== 'string' || !reason.trim() || reason.length > 300) throw new Fail(400, 'Say what’s wrong, in under 300 characters.')
  if ((await find(env, id)).state !== 'live') throw new Fail(404, 'That’s no longer here.')
  await env.DB.prepare('INSERT INTO resource_flags (resource, user_id, reason, created_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT DO UPDATE SET reason = ?3, created_at = ?4').bind(id, u.id, reason.trim(), now).run()
}
/** Reasons only, never who sent them. */
export async function resourceFlags(env: Env, u: User, id: string) {
  if (!canManage(u, details(await find(env, id)))) throw new Fail(403, 'Only people who can edit this see its reports.')
  return (await env.DB.prepare('SELECT reason, created_at AS at FROM resource_flags WHERE resource = ? ORDER BY created_at DESC LIMIT 100').bind(id).all()).results
}

async function drop(env: Env, ids: string[]) {
  if (!ids.length) return
  await env.FILES.delete(ids)
  await env.DB.batch(ids.map((id) => env.DB.prepare("DELETE FROM resources WHERE id = ? AND state = 'sending'").bind(id)))
}
/** Clears uploads that never finished: anyone's after an hour, or your own at once if you're trying the same file again. */
async function sweep(env: Env, now: number, same = '', user = '') {
  const { results } = await env.DB.prepare("SELECT id FROM resources WHERE state = 'sending' AND (created_at < ? OR (same = ? AND created_by = ?)) LIMIT 50").bind(now - HOUR, same, user).all<{ id: string }>()
  await drop(env, results.map((r) => r.id))
}
/** Runs with the reminders. Frees the space of files removed over 30 days ago. */
export async function tidy(env: Env, now: number) {
  await sweep(env, now)
  const { results } = await env.DB.prepare("SELECT id FROM resources WHERE state = 'removed' AND size > 0 AND updated_at < ? LIMIT 50").bind(now - KEEP).all<{ id: string }>()
  if (!results.length) return
  await env.FILES.delete(results.map((r) => r.id))
  await env.DB.batch(results.map((r) => env.DB.prepare('UPDATE resources SET size = 0 WHERE id = ?').bind(r.id)))
}

/** For someone deleting their account: everything of theirs that isn't public goes, files included. */
export async function forgetUploads(env: Env, u: User) {
  const { results } = await env.DB.prepare("SELECT id FROM resources WHERE created_by = ? AND state != 'live'").bind(u.id).all<{ id: string }>()
  for (let i = 0; i < results.length; i += 500) await env.FILES.delete(results.slice(i, i + 500).map((r) => r.id))
  await env.DB.batch([
    env.DB.prepare('DELETE FROM resource_flags WHERE user_id = ?').bind(u.id),
    env.DB.prepare("DELETE FROM resources WHERE created_by = ? AND state = 'sending'").bind(u.id),
    env.DB.prepare(`UPDATE resources SET ${EMPTY} WHERE created_by = ? AND state = 'removed'`).bind(u.id),
  ])
}
