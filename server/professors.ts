import type { People } from '../src/core/materials'
import type { Env } from './http'

/** Mails and rooms, for anyone signed in. Empty until private/professors.sql has been loaded. */
export async function listProfessors(env: Env): Promise<People> {
  const { results } = await env.DB.prepare('SELECT * FROM professors').all<{ name: string; page: string; mail: string; room: string | null }>()
  return Object.fromEntries(results.map(({ name, room, ...x }) => [name, room ? { ...x, room } : x]))
}
