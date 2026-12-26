import { ristretto255_oprf } from '@noble/curves/ed25519.js'
import { codeKey } from '../src/core/cgpa'
import { cleanReview, FEW, WHY_MAX, type MyReview, type QueuedReview, type Review, type ReviewState } from '../src/core/reviews'
import { branchOf, canApproveReviews, managed } from '../src/core/roles'
import type { User } from './auth'
import { Fail, sha, type Env } from './http'
import { logged } from './log'

/**
 * How a review stays anonymous while each person gets only one per course.
 *
 * 1. Signed in, the phone asks for a pass for each of its courses. It picks a random secret and sends it
 *    scrambled ("blinded"). The server stamps the scrambled form with that course's key and notes that this
 *    person has had their pass. It can't see the secret, or the pass the phone unscrambles from the reply.
 * 2. Later, with no cookie, the phone sends its secret, its pass and the review. The server can check that the
 *    pass is one it stamped, but not which of the people it gave passes to is using it.
 *
 * This is the OPRF from RFC 9497. The routes in step 2 must never ask who is signed in, or log who called.
 */
const oprf = ristretto255_oprf.oprf
const bytes = (s: string) => new TextEncoder().encode(s)
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
const unhex = (s: string) => Uint8Array.from(s.match(/../g)!, (x) => parseInt(x, 16))
const isHex = (s: unknown, size: number): s is string => typeof s === 'string' && s.length === size * 2 && /^[0-9a-f]+$/.test(s)

function keyFor(env: Env, course: string) {
  if (!isHex(env.REVIEW_KEY, 32)) throw new Error('REVIEW_KEY isn’t set. It should be 64 hex digits.')
  return oprf.deriveKeyPair(unhex(env.REVIEW_KEY), bytes(`cg-review:${course}`)).secretKey
}
const courseOf = (x: unknown) => {
  const course = codeKey(String(x ?? ''))
  if (!branchOf(course)) throw new Fail(400, 'That course code doesn’t look right.')
  return course
}

/** At most this many in one request, to stay inside the free plan's processor time. */
export const PASSES_AT_ONCE = 5
/** One pass per person per course. Asking again with the same blinded secret repeats the answer, in case the first was lost. */
export async function givePasses(env: Env, u: User, x: any) {
  const l = x?.passes
  if (!Array.isArray(l) || !l.length || l.length > PASSES_AT_ONCE || !l.every((p) => isHex(p?.blinded, 32))) throw new Fail(400, 'That request wasn’t understood.')
  const asked = l.map((p) => ({ course: courseOf(p.course), blinded: p.blinded as string }))
  // Stamped before anything is saved, so a bad request can't use up someone's pass.
  const stamped = asked.map((p) => {
    const key = keyFor(env, p.course)
    try { return hex(oprf.blindEvaluate(key, unhex(p.blinded))) } catch { throw new Fail(400, 'That request wasn’t understood.') }
  })
  const done = await env.DB.batch<{ blinded: string }>(asked.flatMap((p) => [
    env.DB.prepare('INSERT OR IGNORE INTO review_passes (user_id, course, blinded) VALUES (?, ?, ?)').bind(u.id, p.course, p.blinded),
    env.DB.prepare('SELECT blinded FROM review_passes WHERE user_id = ? AND course = ?').bind(u.id, p.course),
  ]))
  return asked.map((p, i) => ({ course: p.course, stamped: done[2 * i + 1]!.results[0]?.blinded === p.blinded ? stamped[i]! : null }))
}

/** Checks a pass and returns what a review is filed under. Never told who is asking. */
async function passOf(env: Env, course: string, x: any): Promise<string> {
  if (!isHex(x?.secret, 32) || !isHex(x?.pass, 64)) throw new Fail(400, 'That request wasn’t understood.')
  const secret = unhex(x.secret)
  const mine = oprf.blind(secret)
  const real = oprf.finalize(secret, mine.blind, oprf.blindEvaluate(keyFor(env, course), mine.blinded))
  // Comparing hashes gives nothing away through timing.
  const pass = await sha(x.pass)
  if ((await sha(hex(real))) !== pass) throw new Fail(403, 'This phone’s pass for this course isn’t valid.')
  return pass
}

interface Row { id: string; course: string; version: number; body: string; state: ReviewState; why: string }
const show = (r: Row): Review => ({ ...JSON.parse(r.body), course: r.course, id: r.id, version: r.version })
const mine = (r: Row): MyReview => ({ ...show(r), state: r.state, why: r.why })

/** Writes a review or replaces the one this pass wrote before. Either way it waits for approval. */
export async function writeReview(env: Env, x: any) {
  const r = cleanReview(x)
  if (!r) throw new Fail(400, 'Something in this review is missing or too long.')
  const pass = await passOf(env, r.course, x)
  const { course, ...body } = r
  await env.DB.prepare(`INSERT INTO reviews (id, course, pass, version, body, state) VALUES (?1, ?2, ?3, 1, ?4, 'waiting')
    ON CONFLICT (course, pass) DO UPDATE SET body = ?4, version = version + 1, state = 'waiting', why = ''`)
    .bind(crypto.randomUUID(), course, pass, JSON.stringify(body)).run()
  return myReview(env, course, pass)
}
const myReview = async (env: Env, course: string, pass: string) => {
  const r = await env.DB.prepare('SELECT * FROM reviews WHERE course = ? AND pass = ?').bind(course, pass).first<Row>()
  return { review: r && mine(r) }
}
export async function readMine(env: Env, x: any) {
  const course = courseOf(x?.course)
  return myReview(env, course, await passOf(env, course, x))
}
export async function removeMine(env: Env, x: any) {
  const course = courseOf(x?.course)
  await env.DB.prepare('DELETE FROM reviews WHERE course = ? AND pass = ?').bind(course, await passOf(env, course, x)).run()
}

export async function listReviews(env: Env, code: string) {
  const course = courseOf(code)
  const [l, n] = await env.DB.batch<any>([
    env.DB.prepare("SELECT * FROM reviews WHERE course = ? AND state = 'shown' ORDER BY json_extract(body, '$.term') DESC, id LIMIT 300").bind(course),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM (SELECT 1 FROM review_passes WHERE course = ? LIMIT ${FEW})`).bind(course),
  ])
  return { reviews: (l!.results as Row[]).map(show), few: n!.results[0].n < FEW }
}

async function find(env: Env, id: string) {
  const r = await env.DB.prepare('SELECT * FROM reviews WHERE id = ?').bind(id).first<Row>()
  if (!r) throw new Fail(404, 'That review has been removed.')
  return r
}
const reason = (x: unknown, ask: string) => {
  if (typeof x !== 'string' || !x.trim() || x.length > WHY_MAX) throw new Fail(400, `${ask}, in under ${WHY_MAX} characters.`)
  return x.trim()
}

/** One report per student per review. */
export async function reportReview(env: Env, u: User, id: string, x: any) {
  const why = reason(x?.reason, 'Say what’s wrong')
  const r = await find(env, id)
  if (r.state !== 'shown') throw new Fail(404, 'That review has been removed.')
  await env.DB.prepare('INSERT INTO review_reports (review_id, user_id, version, reason) VALUES (?1, ?2, ?3, ?4) ON CONFLICT DO UPDATE SET version = ?3, reason = ?4')
    .bind(id, u.id, r.version, why).run()
}

/** Everything this person can act on: waiting, reported or turned down. Reports never say who sent them. */
export async function reviewQueue(env: Env, u: User): Promise<QueuedReview[]> {
  if (managed(u)?.length === 0) return []
  const { results } = await env.DB.prepare(`SELECT r.*, (SELECT json_group_array(p.reason) FROM review_reports p WHERE p.review_id = r.id AND p.version = r.version) AS reports
    FROM reviews r WHERE r.state != 'shown' OR EXISTS (SELECT 1 FROM review_reports p WHERE p.review_id = r.id AND p.version = r.version)
    ORDER BY r.state = 'turned-down', r.course, r.id LIMIT 1000`).all<Row & { reports: string }>()
  return results.filter((r) => canApproveReviews(u, r.course)).map((r) => ({ ...mine(r), reports: JSON.parse(r.reports) }))
}

const CHOICES = {
  approve: { from: ['waiting', 'turned-down'], to: 'shown' },
  reject: { from: ['waiting'], to: 'turned-down' },
  hide: { from: ['shown'], to: 'turned-down' },
  keep: { from: ['shown'], to: 'shown' },
} as const
export type Choice = keyof typeof CHOICES

/** The change log gets the moderator's name and the reason. There's no author to record. */
export async function decide(env: Env, u: User, id: string, x: any, now: number) {
  const c = Object.hasOwn(CHOICES, x?.choice) ? CHOICES[x.choice as Choice] : null
  if (!c) throw new Fail(400, 'That request wasn’t understood.')
  const r = await find(env, id)
  if (!canApproveReviews(u, r.course)) throw new Fail(403, 'Only the owner or this branch’s president can do that.')
  if (r.version !== x.version || !(c.from as readonly string[]).includes(r.state)) throw new Fail(409, 'This review has just changed. Check the new version first.')
  const why = c.to === 'turned-down' ? reason(x.why, 'Give a reason') : ''
  const [done] = await env.DB.batch([
    env.DB.prepare('UPDATE reviews SET state = ?, why = ? WHERE id = ? AND version = ? AND state = ?').bind(c.to, why, id, r.version, r.state),
    logged(env, u, { action: `review.${x.choice}`, course: r.course, target: r.course, detail: why }, now),
    env.DB.prepare('DELETE FROM review_reports WHERE review_id = ?').bind(id),
  ])
  if (!done!.meta.changes) throw new Fail(409, 'This review has just changed. Check the new version first.')
}
