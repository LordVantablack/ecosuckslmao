import { BRANCHES } from './branches'
import { spaced } from './resources'
import { niceName } from './setup'
import { ACTIONS, ROLES, managed, type HeldRole, type LogEntry, type Person, type Role } from './roles'

/** 'CS' is 'Computer Science'. Falls back to the code for anything that isn't a branch, such as a course. */
export const branchName = (value: string) => BRANCHES.find((b) => b[2].includes(value))?.[1] ?? value

/** The branches they look after, for teams(). Undefined is all of them. */
export const branchesOf = (p: Person) => managed(p) ?? undefined

/** What someone is, for under their name: 'Computer Science president'. Covering a rep isn't a title. Empty for students. */
export function titleOf(p: Person): string {
  if (p.admin) return 'Owner'
  return (p.roles ?? []).filter((r) => !r.cover).map((r) => (r.role === 'course' ? `Looks after ${spaced(r.value)}` : `${branchName(r.value)} ${ROLES[r.role].name.toLowerCase()}`)).join(', ')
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

/** 'Aman K.', where a whole name is more than anyone needs. */
export function shortName(name: string): string {
  const w = niceName(name).split(/\s+/)
  return w.length > 1 ? `${w[0]} ${w.at(-1)![0]}.` : w[0]!
}

const CODE = /^([A-Z]{2,5} [A-Z]\d{3}[A-Z]?)\b/
/**
 * One change as a sentence that follows the name of who made it, and what's worth adding below.
 * `titles` are course names by key. A course nobody named there stays as its code.
 */
export function told(l: LogEntry, titles: Map<string, string> = new Map()): { what: string; why: string } {
  const verb = ACTIONS[l.action] ?? l.action
  if (l.action.startsWith('role.')) {
    const [title = '', value = ''] = l.detail.split(', ')
    const course = l.course && [spaced(l.course), titles.get(l.course)].filter(Boolean).join(' ')
    const post = course || `${branchName(value)} as ${title.toLowerCase()}`
    if (l.action === 'role.volunteer' || l.action === 'role.leave') return { what: `${verb} ${post}`, why: '' }
    if (course) return { what: `${verb} ${l.who ? niceName(l.who) : l.target} ${l.action === 'role.add' ? 'to look after' : 'from'} ${course}`, why: '' }
    const who = l.who ? niceName(l.who) : l.target, role = title.toLowerCase()
    return l.action === 'role.add' ? { what: `made ${who} ${role}`, why: branchName(value) } : { what: `removed ${who} as ${role}`, why: '' }
  }
  if (l.action.startsWith('resource.')) {
    const code = spaced(l.course)
    const name = (l.target.startsWith(`${code} `) ? l.target.slice(code.length + 1) : l.target).replace(/, \d{4}-\d\d( Sem \d)?$/, '')
    return { what: `${verb} ${name}`, why: [code, l.detail].filter(Boolean).join('. ') }
  }
  const target = l.target.replace(CODE, (c) => titles.get(c.replace(' ', '')) ?? c)
  // One thing moved: say where to, and what it was before.
  const [, field, was, now] = /^(place|date|start): (.*) → (.*)$/.exec(l.detail) ?? []
  if (l.action === 'eval.edit' && field && !l.detail.includes('; ') && now !== 'none') return { what: `moved ${target} to ${now}`, why: was === 'none' ? '' : `It was ${was}` }
  return { what: `${verb} ${spaced(target)}`.replace(/([A-Z]{2,5}) ([A-Z]\d{3})/g, '$1\u00a0$2'), why: l.detail }
}
