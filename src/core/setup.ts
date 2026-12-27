import { semRank } from './semesters'
import { BRANCHES } from './branches'
import { maybe, semesterNow, usual, usualBefore } from '../data/usual'

/** Shorter names for the branch buttons, in the order people meet them. */
export const BE: [id: string, short: string][] = [
  ['A7', 'CS'], ['AA', 'ECE'], ['A3', 'EEE'], ['A8', 'ENI'], ['AC', 'ECom'], ['AD', 'MnC'], ['A4', 'Mech'], ['A1', 'Chem'], ['AJ', 'Env'],
]
export const MSC: [id: string, short: string][] = [['B1', 'Bio'], ['B2', 'Chem'], ['B3', 'Eco'], ['B4', 'Math'], ['B5', 'Physics'], ['B7', 'Semicon']]
export const branchName = (id: string) => BRANCHES.find((b) => b[0] === id)?.[1] ?? ''
export const shortName = (id: string) => [...BE, ...MSC].find((b) => b[0] === id)?.[1] ?? ''

/** What a BITS mail gives away: f20250123 joined in 2025, and is number 0123. */
export interface Mail { joined: number; number: string; /** f, or h and p for higher degrees and PhDs, whose IDs work differently */ first: boolean; /** the last letter of their ID: G for Goa, P for Pilani */ campus: 'G' | 'P' }
export function readMail(email: string): Mail | null {
  const m = /^([a-z])(20\d\d)(\d{4})@/i.exec(email)
  return m && { joined: Number(m[2]), number: m[3]!, first: m[1]!.toLowerCase() === 'f', campus: /@pilani\./i.test(email) ? 'P' : 'G' }
}

/** Whether they put setup off: no courses yet, or no branch for someone who has one. Masters and PhD students have none here. */
export const unfinished = (p: { done: boolean; be: string; msc: string }, email: string, courses: number) =>
  p.done && (!courses || (!p.be && !p.msc && readMail(email)?.first !== false))

/** The four characters in the middle of an ID: A7PS for one degree, B3A7 for two. */
export const branchCode = (be: string, msc: string) => (msc ? msc + (be || 'PS') : be ? `${be}PS` : '')
export const makeId = (joined: number, number: string, be: string, msc: string, campus: Mail['campus'] = 'G') => `${joined}${branchCode(be, msc)}${number}${campus}`
export const isId = (id: string) => /^20\d\d[A-Z0-9]{4}\d{4}[GP]$/.test(id)
/** Whatever can be read from an ID, even one that's only partly typed. */
export function readId(id: string): { joined: number; be: string; msc: string } {
  const [a, b] = [id.slice(4, 6), id.slice(6, 8)]
  const has = (l: [string, string][], c: string) => (l.some((x) => x[0] === c) ? c : '')
  const msc = has(MSC, a)
  return { joined: /^20\d\d/.test(id) ? Number(id.slice(0, 4)) : 0, msc, be: has(BE, msc ? b : a) }
}

/** Exams end a couple of weeks before the next semester starts, and that next one is what people set up for. */
const soon = (on: Date) => new Date(on.getFullYear(), on.getMonth(), on.getDate() + 14)
/** The semester to set up. Someone past fifth year stays in fifth. */
export function setupSem(joined: number, on: Date): string {
  const d = soon(on), half = d.getMonth() >= 7 ? 1 : 2
  return semesterNow(joined, d) ?? (joined < d.getFullYear() - 2 ? `5-${half}` : `1-${half}`)
}
/**
 * The semester to move on to, or null if they're already in it. Waits for the last exam (a date like 2026-12-16),
 * says no while that date isn't known (null), and stops after the last semester of their degree: four years, or five for a dual one.
 */
export function newSem(who: { joined: number; be: string; msc: string }, now: string, on: Date, lastExam: string | null = ''): string | null {
  if (!who.joined || lastExam === null) return null
  const to = semesterNow(who.joined, soon(on))
  if (!to || semRank(to) <= semRank(now) || Number(to[0]) > (who.be && who.msc ? 5 : 4)) return null
  const days = (Date.parse(lastExam) - on.getTime()) / 86400000
  return days > -1 && days < 30 ? null : to
}
/** The joining year of someone in this year of study, for when the mail doesn't say. */
export const joinedFor = (year: number, on: Date) => { const d = soon(on); return d.getFullYear() - year + (d.getMonth() >= 7 ? 1 : 0) }
export const nth = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n] ?? 'th'}`

export interface Option { code: string; title: string; units: number | null; on: boolean; /** the other courses that would do instead of this one */ or: string[] }
/**
 * This semester's usual courses, ticked, except any already taken. Where there's a choice, only the first is ticked,
 * and where nobody knows the usual ones yet, none are. */
export function usualOptions(be: string, msc: string, sem: string, all: [string, string, number | null][], taken: (code: string) => boolean): Option[] {
  const known = new Map(all.map((e) => [e[0], e])), branches = [msc, be].filter(Boolean)
  const unsure = maybe(branches, sem).filter((c) => known.has(c) && !taken(c)).map((c) => ({ code: c, title: known.get(c)![1], units: known.get(c)![2], on: false, or: [] }))
  // Their own subject first, then what every branch takes.
  const rows = usual(branches, sem)
  return unsure.length ? unsure : [...rows.filter((r) => r.length === 1), ...rows.filter((r) => r.length > 1)].flatMap((codes) =>
    codes.filter((c) => known.has(c)).map((c, i) => ({ code: c, title: known.get(c)![1], units: known.get(c)![2], on: i === 0 && !codes.some(taken), or: codes.filter((x) => x !== c) })))
}
export interface Past { sem: string; code: string; title: string; units: number }
/** The usual courses of every semester before this one, less any they already have. Where there was a choice, it's the first. */
export function pastCourses(be: string, msc: string, joined: number, sem: string, all: [string, string, number | null][], has: (code: string) => boolean): Past[] {
  const known = new Map(all.map((e) => [e[0], e])), seen = new Set<string>()
  return usualBefore([msc, be].filter(Boolean), joined, sem).flatMap((s) => s.codes.flatMap((codes): Past[] => {
    const e = known.get(codes[0]!), units = e?.[2]
    if (!e || units == null || codes.some((c) => has(c) || seen.has(c))) return []
    seen.add(e[0])
    return [{ sem: s.sem, code: e[0], title: e[1], units }]
  }))
}
/** Electives to show before anyone searches: humanities courses on the timetable. */
export const suggested = (timetable: string[], known: Set<string>, all: [string, string, number | null][]): Option[] =>
  all.filter((e) => /^HSS F/.test(e[0]) && e[1] !== 'Study Project' && timetable.includes(e[0]) && !known.has(e[0])).map(([code, title, units]) => ({ code, title, units, on: false, or: [] }))
/** Ticks or unticks a course. Ticking one of a choice unticks the other. */
export function flip(list: Option[], code: string): Option[] {
  const on = !list.find((o) => o.code === code)?.on
  return list.map((o) => (o.code === code ? { ...o, on } : on && o.or.includes(code) ? { ...o, on: false } : o))
}

/** The courses to save, once they've checked the list. */
export const ticked = (...lists: Option[][]) => lists.flat().filter((o) => o.on).map((o) => ({ code: o.code, title: o.title, units: o.units ?? 0 }))

/** BITS accounts are often in capitals: ARJUN MEHTA to Arjun Mehta. Anything else is left as they wrote it. */
export const niceName = (name: string) => (name === name.toUpperCase() ? name.toLowerCase().replace(/(^|[\s.'-])\p{L}/gu, (c) => c.toUpperCase()) : name).trim()
/** What to call them: the nickname they chose, or their first name. */
export const callName = (nick: string, name: string) => nick.trim() || niceName(name).split(/\s+/)[0]
