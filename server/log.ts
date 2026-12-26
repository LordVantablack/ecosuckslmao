import type { User } from './auth'
import type { Env } from './http'

/**
 * A line in the change log. Put it straight after the change it describes, in the same batch:
 * it's only written if that change really happened.
 */
export const logged = (env: Env, u: User, action: string, target: string, detail: string, now: number) =>
  env.DB.prepare('INSERT INTO log (at, who, name, action, target, detail) SELECT ?, ?, ?, ?, ?, ? WHERE changes() > 0').bind(now, u.email, u.name, action, target, detail.slice(0, 500))
