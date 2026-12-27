import type { OwnMove } from './moves'

export type Kind = 'L' | 'T' | 'P'
export const KINDS: Record<Kind, string> = { L: 'Lecture', T: 'Tutorial', P: 'Practical' }
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
export const DAYNAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** [day (0 = Mon), hour (1 = 8 AM)] */
export type Slot = [day: number, hour: number]
export type Section = [kind: Kind, number: number, teacher: string, slots: Slot[], room: string]
/** [date, start, end]; the times can be missing */
export type Exam = [date: string, start?: string, end?: string]
export interface Offering { t: string; u: number | null; m: Exam | null; c: Exam | null; s: Section[] }
export interface Timetable { term: string; courses: Record<string, Offering> }
/** Which section of each kind a student is in. */
export type Picks = Partial<Record<Kind, number>>

export interface Taken { id: string; code: string; offering: Offering; picks: Picks }
export interface Block { id: string; code: string; kind: Kind; section: number; day: number; from: number; to: number; room: string; teacher: string; clash: boolean
  /** set when they moved this class: `from`, `to` and `room` are theirs, and `day` is where it is now */
  move?: OwnMove
  /** the date the timetable has a moved class on */
  origin?: string }

export const kindsOf = (o: Offering) => (['L', 'T', 'P'] as Kind[]).filter((k) => o.s.some((s) => s[0] === k))
/** A kind with one section picks itself. */
export function chosen(o: Offering, picks: Picks): Section[] {
  return kindsOf(o).flatMap((k) => {
    const all = o.s.filter((s) => s[0] === k)
    const s = all.length === 1 ? all[0] : all.find((x) => x[1] === picks[k])
    return s ? [s] : []
  })
}
export const undecided = (o: Offering, picks: Picks) => {
  const has = new Set(chosen(o, picks).map((s) => s[0]))
  return kindsOf(o).filter((k) => !has.has(k))
}

/** The week, back-to-back hours joined, anything overlapping marked. */
export function week(taken: Taken[]): Block[] {
  const count = new Map<string, number>()
  const blocks: Block[] = []
  for (const t of taken)
    for (const [kind, section, teacher, slots, room] of chosen(t.offering, t.picks)) {
      for (const [d, h] of slots) count.set(`${d}-${h}`, (count.get(`${d}-${h}`) ?? 0) + 1)
      for (const [day, hour] of [...slots].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
        const last = blocks.at(-1)
        if (last && last.id === t.id && last.kind === kind && last.day === day && last.to === hour) last.to = hour + 1
        else blocks.push({ id: t.id, code: t.code, kind, section, day, from: hour, to: hour + 1, room, teacher, clash: false })
      }
    }
  for (const b of blocks) for (let h = b.from; h < b.to; h++) if (count.get(`${b.day}-${h}`)! > 1) b.clash = true
  return blocks.sort((a, b) => a.day - b.day || a.from - b.from)
}

/**
 * Fills in undecided sections so nothing overlaps, keeping what's already
 * picked. Returns null if there is no way to do it.
 */
export function autoPick(taken: Taken[]): Record<string, Picks> | null {
  const busy = new Set<string>()
  const picks: Record<string, Picks> = Object.fromEntries(taken.map((t) => [t.id, { ...t.picks }]))
  for (const t of taken) for (const s of chosen(t.offering, t.picks)) for (const x of s[3]) busy.add(x.join())
  const todo = taken
    .flatMap((t) => undecided(t.offering, t.picks).map((k) => ({ id: t.id, kind: k, options: t.offering.s.filter((s) => s[0] === k) })))
    .sort((a, b) => a.options.length - b.options.length)
  let steps = 0
  const go = (i: number): boolean => {
    if (i === todo.length) return true
    if (++steps > 200_000) return false
    const { id, kind, options } = todo[i]!
    // Sections with a listed time first: "no time listed" isn't really free.
    for (const s of [...options].sort((a, b) => +!a[3].length - +!b[3].length)) {
      const keys = s[3].map((x) => x.join())
      if (keys.some((k) => busy.has(k))) continue
      keys.forEach((k) => busy.add(k))
      picks[id]![kind] = s[1]
      if (go(i + 1)) return true
      keys.forEach((k) => busy.delete(k))
      delete picks[id]![kind]
    }
    return false
  }
  return go(0) ? picks : null
}

export interface ExamRow { code: string; name: 'Midsem' | 'Compre'; exam: Exam; clash: boolean }
export function exams(taken: Taken[]): ExamRow[] {
  const rows: ExamRow[] = taken.flatMap((t) => [
    ...(t.offering.m ? [{ code: t.code, name: 'Midsem' as const, exam: t.offering.m, clash: false }] : []),
    ...(t.offering.c ? [{ code: t.code, name: 'Compre' as const, exam: t.offering.c, clash: false }] : []),
  ])
  for (const a of rows)
    a.clash = rows.some((b) => a !== b && a.exam[0] === b.exam[0] && !!a.exam[1] && !!b.exam[1] && a.exam[1] < b.exam[2]! && b.exam[1] < a.exam[2]!)
  return rows.sort((a, b) => (a.exam.join() < b.exam.join() ? -1 : 1))
}

/** Exams that overlap, grouped. One with no time out yet clashes with nothing. */
export function examClashes(list: Pick<Taken, 'code' | 'offering'>[]): ExamRow[][] {
  const groups: ExamRow[][] = []
  let until = ''
  for (const r of exams(list.map((t) => ({ ...t, id: t.code, picks: {} })))) {
    const [date, start, end] = r.exam
    if (!start) continue
    const last = groups.at(-1)
    // An exam with no end listed still clashes with one that starts at the same moment.
    if (last && (`${date} ${start}` < until || last.some((x) => x.exam[0] === date && x.exam[1] === start))) last.push(r)
    else { groups.push([r]); until = '' }
    const over = `${date} ${end ?? start}`
    if (over > until) until = over
  }
  return groups.filter((g) => new Set(g.map((r) => r.code)).size > 1)
}

/** Hour 1 starts at 8:00, and each class runs 50 minutes. */
/** Hour 1 starts at 8:00, and classes end 10 minutes before the hour. In minutes since midnight. A moved class can start partway through an hour. */
export const startMin = (b: Pick<Block, 'from'>) => Math.round((b.from + 7) * 60)
export const endMin = (b: Pick<Block, 'to'>) => Math.round((b.to + 7) * 60) - 10
const inWords = (m: number) => clock(Math.floor(m / 60) % 24, m % 60)
export const startOf = (from: number) => inWords(startMin({ from }))
export const endOf = (to: number) => inWords(endMin({ to }))
/** The same class can come twice in a day once one is moved, so this says where it came from too. */
export const blockKey = (b: Block) => `${b.id} ${b.kind} ${b.day} ${b.from}${b.move ? ` ${b.move.id}` : ''}`
export function clock(h: number, m: number) {
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}
