import { codeKey } from '../core/cgpa'
import { branchOf } from '../core/shared'
import type { CgDb } from './db'
import { passes, type Proof } from './remote'

/**
 * A pass to review one course, once. server/reviews.ts explains how it works.
 * It stays on this device and in backups. Never send it with anything that says who you are.
 */
export interface Pass {
  /** email and course, so two people can share a device */
  id: string
  course: string
  secret: string
  blind: string
  blinded: string
  /** '' until the server has answered */
  pass: string
  /** True once a review was sent, so we know to ask how it's doing. */
  used: boolean
  /** The pass went to another device, so there isn't one here. */
  elsewhere: boolean
}
export const passId = (email: string, course: string) => `${email}:${course}`
export const proof = (p: Pass): Proof => ({ course: p.course, secret: p.secret, pass: p.pass })

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
const unhex = (s: string) => Uint8Array.from(s.match(/../g)!, (x) => parseInt(x, 16))

/**
 * Fetches passes for every course at once, long before anyone writes. That way, holding one says only
 * that you have the course, and when you got it says nothing about when you wrote.
 */
export async function fetchPasses(db: CgDb, email: string, codes: string[]): Promise<void> {
  const courses = [...new Set(codes.map(codeKey))].filter(branchOf)
  const have = await db.passes.bulkGet(courses.map((c) => passId(email, c)))
  const need = courses.flatMap((course, i) => (have[i]?.pass || have[i]?.elsewhere ? [] : [{ course, was: have[i] }]))
  if (!need.length) return
  const { ristretto255_oprf: { oprf } } = await import('@noble/curves/ed25519.js')
  for (let i = 0; i < need.length; i += 5) {
    const batch = need.slice(i, i + 5).map(({ course, was }): Pass => {
      if (was) return was
      const secret = crypto.getRandomValues(new Uint8Array(32))
      const b = oprf.blind(secret)
      return { id: passId(email, course), course, secret: hex(secret), blind: hex(b.blind), blinded: hex(b.blinded), pass: '', used: false, elsewhere: false }
    })
    // Saved first: if the answer gets lost, asking again with the same one still works.
    await db.passes.bulkPut(batch)
    const got = new Map((await passes(batch.map(({ course, blinded }) => ({ course, blinded })))).map((g) => [g.course, g.stamped]))
    await db.passes.bulkPut(batch.map((p) => {
      const stamped = got.get(p.course)
      return stamped ? { ...p, blind: '', blinded: '', pass: hex(oprf.finalize(unhex(p.secret), unhex(p.blind), unhex(stamped))) } : { ...p, elsewhere: true }
    }))
  }
}

/** Passes in a backup. Any that don't look right are left out. */
export function readPasses(text: string): Pass[] {
  const l = JSON.parse(text)?.passes
  const ok = (s: unknown, size: number) => typeof s === 'string' && s.length === size * 2 && /^[0-9a-f]+$/.test(s)
  return Array.isArray(l) ? l.slice(0, 1000).flatMap((p): Pass[] => {
    if (typeof p?.id !== 'string' || p.id.length > 200 || typeof p.course !== 'string' || !branchOf(p.course) || !p.id.endsWith(`:${p.course}`)) return []
    if (!ok(p.secret, 32) || !ok(p.pass, 64)) return []
    return [{ id: p.id, course: p.course, secret: p.secret, blind: '', blinded: '', pass: p.pass, used: p.used === true, elsewhere: false }]
  }) : []
}
