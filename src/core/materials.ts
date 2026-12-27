import { codeKey } from './cgpa'
import { allEvals, isPast, nowParts, type Eval } from './evals'
import { findResources, looksLikeCode, spaced, type Filter, type Resource } from './resources'
import type { Kind, Slot, Timetable } from './timetable'

/** What the Materials screens list: files grouped by course, courses, professors and evals. */

// --- files ------------------------------------------------------------------
export interface FileGroup { course: string; files: Resource[]; /** the course's next eval */ next?: Eval }
/** Your files under each course, with the course whose eval comes first at the top. A file for two of your courses shows under both. */
export function fileGroups(all: Resource[], codes: string[], evals: Eval[], f: Filter, titleOf: (key: string) => string, now = nowParts()): FileGroup[] {
  const next = nextEvals(evals, now)
  const found = findResources(all, { ...f, course: undefined }, titleOf)
  return codes.map(codeKey)
    .map((course, i) => ({ course, i, files: found.filter((r) => r.courses.includes(course)), next: next.get(course) }))
    .filter((g) => g.files.length)
    .sort((a, b) => order(a.next).localeCompare(order(b.next)) || a.i - b.i)
    .map(({ i: _, next, ...g }) => (next ? { ...g, next } : g))
}
const order = (e?: Eval) => (e ? `${e.date} ${e.start || '99'}` : '9999')
/** Each course's next eval that isn't over. */
export function nextEvals(evals: Eval[], now = nowParts()): Map<string, Eval> {
  const out = new Map<string, Eval>()
  for (const e of evals) {
    const k = codeKey(e.code)
    if (!k || e.kind === 'Reminder' || isPast(e, now)) continue
    const old = out.get(k)
    if (!old || order(e) < order(old)) out.set(k, e)
  }
  return out
}

// --- professors --------------------------------------------------------------
/** One class a professor takes. `codes` has more than one when the same class runs under several. */
export interface Class { codes: string[]; title: string; kind: Kind; section: number; slots: Slot[]; room: string }
export interface Professor { name: string; classes: Class[]; mail?: string; room?: string; /** their page on BITS's site */ page?: string }
/** From the server, by name. It's never in the app itself, because the app's files are public. */
export type People = Record<string, { page: string; mail: string; room?: string }>
/** Two spellings of one person in the timetable. */
const SAME: Record<string, string> = { 'Gautam G Bacher': 'Gautam Bacher', 'Narayan Manjarekar': 'Narayan Suresh Manjarekar' }

/** Everyone the timetable names, in order of name. Without `people` there are no mails or rooms, and the rest still works. */
export function professors(t: Timetable, people: People = {}): Professor[] {
  const by = new Map<string, Professor>()
  for (const [code, o] of Object.entries(t.courses))
    for (const [kind, section, teacher, slots, room] of o.s) {
      const name = realName(teacher)
      if (!name) continue
      let who = by.get(name)
      if (!who) {
        const x = Object.hasOwn(people, name) ? people[name] : undefined
        by.set(name, (who = { name, classes: [], ...(x && { mail: `${x.mail}@goa.bits-pilani.ac.in`, page: `https://www.bits-pilani.ac.in/goa/${x.page}/`, ...(x.room && { room: x.room }) }) }))
      }
      const twin = who.classes.find((c) => c.kind === kind && c.section === section && c.title === o.t && c.room === room && c.slots.join() === slots.join())
      if (twin) twin.codes.push(codeKey(code))
      else who.classes.push({ codes: [codeKey(code)], title: o.t, kind, section, slots, room })
    }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name))
}
export const realName = (teacher: string) => (Object.hasOwn(SAME, teacher) ? SAME[teacher]! : teacher)
/** What they teach, each course once. */
export const teaches = (p: Professor) => [...new Set(p.classes.map((c) => c.title))]
/** The first of your courses they teach, by its key, if they teach any. */
export const yourCourse = (p: Professor, mine: Set<string>) => p.classes.flatMap((c) => c.codes).find((c) => mine.has(c))

/** Every word has to be in their name, or in the code or name of something they teach. */
export function findProfessors(all: Professor[], q: string, course?: (key: string) => boolean): Professor[] {
  const words = split(q)
  const tight = words.join('')
  const rank = (p: Professor) => {
    if (!words.length) return 0
    const name = p.name.toLowerCase()
    if (name.startsWith(words.join(' '))) return 0
    if (words.every((w) => name.split(/[\s.]+/).some((n) => n.startsWith(w)))) return 1
    const codes = p.classes.flatMap((c) => c.codes)
    if (codes.some((c) => c.toLowerCase().startsWith(tight))) return 2
    if (looksLikeCode(q)) return -1
    const hay = [name, ...codes, ...teaches(p)].join(' ').toLowerCase()
    return words.every((w) => hay.includes(w)) ? 3 : -1
  }
  return all.filter((p) => !course || p.classes.some((c) => c.codes.some(course)))
    .map((p) => [rank(p), p] as const).filter((x) => x[0] >= 0).sort((a, b) => a[0] - b[0]).map((x) => x[1])
}
const split = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean)

const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const hour = (h: number) => `${(h + 7) % 12 || 12} ${h + 7 < 12 ? 'AM' : 'PM'}`
/** 'Monday 5 PM, Tuesday and Thursday 12 PM', or '' when no time is listed. */
export function slotText(slots: Slot[]): string {
  const days = new Map<number, number[]>()
  for (const [d, h] of slots) days.set(d, [...(days.get(d) ?? []), h].sort((a, b) => a - b))
  const same = new Map<string, number[]>()
  for (const [d, hs] of [...days].sort((a, b) => a[0] - b[0])) {
    // Back-to-back hours are one class: 'Friday 2 PM to 4 PM'.
    const runs: [number, number][] = []
    for (const h of hs) { const last = runs.at(-1); if (last && last[1] === h) last[1] = h + 1; else runs.push([h, h + 1]) }
    const text = runs.map(([a, b]) => (b - a > 1 ? `${hour(a)} to ${hour(b)}` : hour(a))).join(' and ')
    same.set(text, [...(same.get(text) ?? []), d])
  }
  return [...same].map(([t, d]) => `${list(d.map((x) => NAMES[x]!))} ${t}`).join(', ')
}
export const list = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`)

// --- evals -------------------------------------------------------------------
/** Timetable exams for every course, minus any that already have a post, which are in `known`. */
export function examsOf(t: Timetable, known: Eval[], course: (key: string) => boolean = () => true): Eval[] {
  const taken = Object.entries(t.courses).filter(([k]) => course(codeKey(k))).map(([k, offering]) => ({ id: k, code: k, offering, picks: {} }))
  return allEvals(known.filter((e) => e.kind !== 'Reminder' && e.code && course(codeKey(e.code))), taken)
}
export function findEvals(all: Eval[], q: string, kind: Eval['kind'] | '', titleOf: (key: string) => string): Eval[] {
  const words = split(q)
  const tight = words.join('')
  return all.filter((e) => {
    if (kind && e.kind !== kind) return false
    const k = codeKey(e.code)
    if (!words.length || k.toLowerCase().startsWith(tight)) return true
    if (looksLikeCode(q)) return false
    const hay = [spaced(k), k, titleOf(k), e.title, e.kind, e.place].join(' ').toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}
export interface EvalGroup { name: 'Today' | 'This week' | 'Next week' | 'Later'; evals: Eval[] }
/** What's still to come, soonest first. Weeks start on Monday. */
export function evalGroups(all: Eval[], now = nowParts()): EvalGroup[] {
  const day = (d: string) => Math.round(Date.parse(d + 'T00:00Z') / 86400000)
  const week = (d: string) => Math.floor((day(d) + 3) / 7) // 1 January 1970 was a Thursday
  const out: EvalGroup[] = []
  for (const e of all.filter((x) => !isPast(x, now)).sort((a, b) => order(a).localeCompare(order(b)) || a.code.localeCompare(b.code))) {
    const off = week(e.date) - week(now.date)
    const name = e.date === now.date ? 'Today' : off === 0 ? 'This week' : off === 1 ? 'Next week' : 'Later'
    if (out.at(-1)?.name === name) out.at(-1)!.evals.push(e)
    else out.push({ name, evals: [e] })
  }
  return out
}
