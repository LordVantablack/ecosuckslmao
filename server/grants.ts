import { codeKey } from '../src/core/cgpa'
import type { User } from './auth'
import { Fail, type Env } from './http'
import { branchOf } from '../src/core/shared'

function read(x: any, env: Env) {
  const email = String(x?.email ?? '').trim().toLowerCase()
  const value = codeKey(String(x?.value ?? ''))
  if (!/^[^@\s]+@[^@\s]+$/.test(email) || !email.endsWith('@' + env.ALLOWED_DOMAIN)) throw new Fail(400, `Use their @${env.ALLOWED_DOMAIN} email.`)
  if (x.kind === 'branch' ? !/^[A-Z]{2,5}$/.test(value) : x.kind !== 'course' || !branchOf(value)) throw new Fail(400, 'Use a branch like CS, or a course like MATH F211.')
  return [email, x.kind as string, value] as const
}
const only = (u: User) => { if (!u.admin) throw new Fail(403, 'Only an admin can do that.') }

export async function listGrants(env: Env, u: User) {
  only(u)
  return (await env.DB.prepare('SELECT email, kind, value, granted_at AS at FROM grants ORDER BY kind, value, email').all()).results
}
export async function addGrant(env: Env, u: User, x: any, now: number) {
  only(u)
  await env.DB.prepare('INSERT OR IGNORE INTO grants (email, kind, value, granted_by, granted_at) VALUES (?, ?, ?, ?, ?)').bind(...read(x, env), u.id, now).run()
}
export async function removeGrant(env: Env, u: User, x: any) {
  only(u)
  await env.DB.prepare('DELETE FROM grants WHERE email = ? AND kind = ? AND value = ?').bind(...read(x, env)).run()
}
