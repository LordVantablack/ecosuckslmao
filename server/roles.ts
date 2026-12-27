import { codeKey } from '../src/core/cgpa'
import { ROLES, branchOf, canManage, managed, type Role } from '../src/core/roles'
import type { Profile } from '../src/core/account'
import type { User } from './auth'
import { Fail, type Env } from './http'
import { logged } from './log'

function read(x: any, env: Env, u: User) {
  const email = String(x?.email ?? '').trim().toLowerCase()
  const role = String(x?.role) as Role
  const value = codeKey(String(x?.value ?? ''))
  if (!Object.hasOwn(ROLES, role)) throw new Fail(400, 'Choose a role.')
  if (!/^[^@\s]+@[^@\s]+$/.test(email) || !email.endsWith('@' + env.ALLOWED_DOMAIN)) throw new Fail(400, `Use their @${env.ALLOWED_DOMAIN} email.`)
  if (role === 'course' ? !branchOf(value) : !/^[A-Z]{2,5}$/.test(value)) throw new Fail(400, role === 'course' ? 'Use a course code like MATH F211.' : 'Use a branch like CS.')
  if (!canManage(u, role, value)) throw new Fail(403, 'You can’t change who does that.')
  const done = { branch: role === 'course' ? branchOf(value) : value, course: role === 'course' ? value : '', target: email, detail: `${ROLES[role].name}, ${value}` }
  return { email, role, value, done }
}

export async function listRoles(env: Env, u: User) {
  const branches = managed(u)
  if (branches && !branches.length) throw new Fail(403, 'Only the owner and presidents can see this.')
  const { results } = await env.DB.prepare('SELECT r.email, r.role, r.value, r.added_at AS at, u.name FROM roles r LEFT JOIN users u ON u.email = r.email ORDER BY r.value, r.added_at').all<{ email: string; role: Role; value: string; at: number; name: string | null }>()
  return branches ? results.filter((r) => branches.includes(r.role === 'course' ? branchOf(r.value)! : r.value)) : results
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
  const { email, role, value, done } = read(x, env, u)
  await env.DB.batch([
    env.DB.prepare('DELETE FROM roles WHERE email = ? AND role = ? AND value = ?').bind(email, role, value),
    logged(env, u, { action: 'role.remove', ...done }, now),
  ])
}
