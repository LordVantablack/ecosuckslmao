import { BRANCHES } from '../src/core/branches'
import { codeKey } from '../src/core/cgpa'
import { MOST_TAKEN, ROLES, branchOf, canManage, canVolunteer, isOpen, isShared, managed, type HeldRole, type Role } from '../src/core/roles'
import type { Profile } from '../src/core/account'
import catalog from '../src/data/catalog.json'
import type { User } from './auth'
import { domains, Fail, type Env } from './http'
import { logged } from './log'

function read(x: any, env: Env, u: User, allowed = (role: Role, value: string, _email: string) => canManage(u, role, value)) {
  const email = String(x?.email ?? '').trim().toLowerCase()
  const role = String(x?.role) as Role
  const value = codeKey(String(x?.value ?? ''))
  if (!Object.hasOwn(ROLES, role)) throw new Fail(400, 'Choose a role.')
  if (!/^[^@\s]+@[^@\s]+$/.test(email) || !domains(env).includes(email.split('@')[1]!)) throw new Fail(400, `Use their ${domains(env).map((d) => `@${d}`).join(' or ')} email.`)
  if (role === 'course' ? !branchOf(value) : !/^[A-Z]{2,5}$/.test(value)) throw new Fail(400, role === 'course' ? 'Use a course code like MATH F211.' : 'Use a branch like CS.')
  if (!allowed(role, value, email)) throw new Fail(403, 'You can’t change who does that.')
  const done = { branch: role === 'course' ? branchOf(value) : value, course: role === 'course' ? value : '', target: email, detail: `${ROLES[role].name}, ${value}` }
  return { email, role, value, done }
}

export async function listRoles(env: Env, u: User) {
  const branches = managed(u)
  if (branches && !branches.length) throw new Fail(403, 'Only the owner and presidents can see this.')
  const { results } = await env.DB.prepare('SELECT r.email, r.role, r.value, r.added_at AS at, r.added_by = r.email AS volunteer, u.name FROM roles r LEFT JOIN users u ON u.email = r.email ORDER BY r.value, r.added_at').all<{ email: string; role: Role; value: string; at: number; volunteer: number; name: string | null }>()
  return branches ? results.filter((r) => branches.includes(r.role === 'course' ? branchOf(r.value)! : r.value)) : results
}

const everyone = async (env: Env) => (await env.DB.prepare('SELECT role, value FROM roles').all<HeldRole>()).results
/** Which of these courses, and which years of these branches, nobody looks after. Anyone signed in can ask. */
export async function listOpen(env: Env, courses: string[], branches: string[]): Promise<{ open: HeldRole[] }> {
  const held = await everyone(env)
  const all: HeldRole[] = [
    ...branches.slice(0, 2).flatMap((value) => (Object.keys(ROLES) as Role[]).filter((r) => r !== 'course').map((role) => ({ role, value }))),
    ...courses.slice(0, 20).map((c) => ({ role: 'course' as const, value: codeKey(c) })),
  ]
  return { open: all.filter((r) => isOpen(held, r.role, r.value)) }
}

/** A real branch. A first-year rep looks after every branch's first year, so a made-up one would let anyone in. */
const isBranch = (value: string) => BRANCHES.some(([, , own]) => own.includes(value))
/** A course that exists. The list has every one in the timetable too. */
const isCourse = (value: string) => (known ??= new Set(catalog.map((c) => codeKey(String(c[0]))))).has(value)
let known: Set<string> | undefined
/** Takes on something nobody looks after. It starts at once, without anyone's approval. */
export async function volunteer(env: Env, u: User, x: any, now: number) {
  const { email, role, value, done } = read({ ...x, email: u.email }, env, u, (role, value) => canVolunteer(role) && (role === 'course' ? isCourse(value) : isBranch(value)))
  if (!isOpen(await everyone(env), role, value)) throw new Fail(409, 'Someone looks after this already.')
  // Barred from everything, not only what they lost: a year can be taken back course by course, and first year through any branch.
  const last = await env.DB.prepare("SELECT action FROM log WHERE target = ?1 AND email != ?1 AND action IN ('role.add', 'role.remove') ORDER BY id DESC LIMIT 1").bind(email).first<string>('action')
  if (last === 'role.remove') throw new Fail(403, 'You were removed from a role before, so you can’t take one on yourself. Ask the owner to add you.')
  const [r] = await env.DB.batch([
    // Checked again here, so of two people tapping at once only the first gets it, and nobody can go over the limit by tapping fast.
    env.DB.prepare('INSERT INTO roles SELECT ?1, ?2, ?3, ?1, ?4 WHERE NOT EXISTS (SELECT 1 FROM roles WHERE role = ?2 AND (value = ?3 OR ?5)) AND (SELECT COUNT(*) FROM roles WHERE email = ?1 AND added_by = ?1) < ?6').bind(email, role, value, now, isShared(role) ? 1 : 0, MOST_TAKEN),
    logged(env, u, { action: 'role.volunteer', ...done }, now),
  ])
  if (r!.meta.changes) return
  const taken = await env.DB.prepare('SELECT COUNT(*) AS n FROM roles WHERE email = ?1 AND added_by = ?1').bind(email).first<number>('n')
  throw new Fail(409, taken! >= MOST_TAKEN ? `You can take on ${MOST_TAKEN} things at a time. Stop one first.` : 'Someone just took this on.')
}

/** Leaves every role they have, when they delete their account, so someone else can have the place. */
export async function leaveRoles(env: Env, u: User, now: number) {
  const { results } = await env.DB.prepare('SELECT role, value FROM roles WHERE email = ?').bind(u.email).all<HeldRole>()
  for (const r of results) await removeRole(env, u, { ...r, email: u.email }, now)
}

/** Whose address this is, to check before giving them a role. Null if they haven't signed in yet. */
export async function nameFor(env: Env, u: User, email: string): Promise<{ name: string | null; be?: string; msc?: string; joined?: number }> {
  if (managed(u)?.length === 0) throw new Fail(403, 'Only the owner and presidents can see this.')
  const r = await env.DB.prepare("SELECT u.name, i.body FROM users u LEFT JOIN items i ON i.user_id = u.id AND i.kind = 'me' WHERE u.email = ?").bind(email.trim().toLowerCase()).first<{ name: string; body: string | null }>()
  if (!r) return { name: null }
  // Branch and year only, so it's clear this is the right person. Their ID and reminders are nobody else's business.
  const { be, msc, joined } = r.body ? (JSON.parse(r.body) as Profile) : ({} as Partial<Profile>)
  return { name: r.name, be, msc, joined }
}

export async function addRole(env: Env, u: User, x: any, now: number) {
  const { email, role, value, done } = read(x, env, u)
  const { max, name } = ROLES[role]
  // Counting and adding in one step, so two people can't both take the last place.
  const [r] = await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO roles SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM roles WHERE role = ?2 AND value = ?3) < ?6').bind(email, role, value, u.email, now, max),
    logged(env, u, { action: 'role.add', ...done }, now),
  ])
  if (r!.meta.changes) return
  if (await env.DB.prepare('SELECT 1 FROM roles WHERE email = ? AND role = ? AND value = ?').bind(email, role, value).first()) return
  throw new Fail(409, `${value} already has ${max === 1 ? `a ${name.toLowerCase()}` : `${max} ${name.toLowerCase()}s`}. Remove one first.`)
}

export async function removeRole(env: Env, u: User, x: any, now: number) {
  // Anyone can give up their own.
  const { email, role, value, done } = read(x, env, u, (role, value, email) => email === u.email || canManage(u, role, value))
  await env.DB.batch([
    env.DB.prepare('DELETE FROM roles WHERE email = ? AND role = ? AND value = ?').bind(email, role, value),
    logged(env, u, { action: email === u.email ? 'role.leave' : 'role.remove', ...done }, now),
  ])
}
