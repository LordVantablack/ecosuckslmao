import { BRANCHES } from './branches'
import { ROLES, managed, type HeldRole, type LogEntry, type Person, type Role } from './roles'

/** 'CS' is 'Computer Science'. Falls back to the code for anything that isn't a branch, such as a course. */
export const branchName = (value: string) => BRANCHES.find((b) => b[2].includes(value))?.[1] ?? value

/** The branches they look after, for teams(). Undefined is all of them. */
export const branchesOf = (p: Person) => managed(p) ?? undefined

/** What someone is, for under their name: 'Computer Science president'. Covering a rep isn't a title. Empty for students. */
export function titleOf(p: Person): string {
  if (p.admin) return 'Owner'
  return (p.roles ?? []).filter((r) => !r.cover && r.role !== 'course').map((r) => `${branchName(r.value)} ${ROLES[r.role].name.toLowerCase()}`).join(', ')
}

export type Seat = Exclude<Role, 'course'>
export const SEATS: Seat[] = ['president', 'rep2', 'rep1']
export interface Team<P> { value: string; name: string; seats: Record<Seat, P | null> }
/** Every branch with who holds each role. `only` keeps to those branches. */
export function teams<P extends HeldRole>(list: P[], only?: string[]): Team<P>[] {
  const known = BRANCHES.map((b) => b[2][0]!)
  const others = list.filter((p) => p.role !== 'course' && !known.includes(p.value)).map((p) => p.value)
  return [...new Set([...known, ...others])].filter((v) => !only || only.includes(v)).map((value) => {
    const who = (role: Seat) => list.find((p) => p.value === value && p.role === role) ?? null
    return { value, name: branchName(value), seats: { president: who('president'), rep2: who('rep2'), rep1: who('rep1') } }
  }).sort((a, b) => a.name.localeCompare(b.name))
}

/** Log entries under the day they happened, in the order given. */
export function byDay(log: LogEntry[], now = new Date()): { day: string; entries: LogEntry[] }[] {
  const key = (d: Date) => d.toLocaleDateString('en-CA')
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  const out: { day: string; entries: LogEntry[] }[] = []
  for (const l of log) {
    const at = new Date(l.at)
    const day = key(at) === key(now) ? 'Today' : key(at) === key(yesterday) ? 'Yesterday'
      : at.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', ...(at.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) })
    if (out.at(-1)?.day !== day) out.push({ day, entries: [] })
    out.at(-1)!.entries.push(l)
  }
  return out
}
