import { codeKey } from './cgpa'
import { addDays, weekOf, weekday } from './dates'
import { realDate } from './evals'
import { isSemester } from './semesters'
import type { Block, Kind, Slot } from './timetable'

/**
 * A class this student has at another day, time or room than the timetable says, for one date or every week.
 *
 * The timetable itself is never changed. Each move remembers what the timetable said at the time, so if that
 * changes later the app can ask which to keep, and deleting the move puts the class back.
 */
export interface Move {
  code: string
  sem: string
  kind: Kind
  section: number
  /** What the timetable said: day (0 = Mon), hours (1 = 8 AM) and room. */
  day: number
  from: number
  to: number
  room: string
  /** The section's other classes then, so a class the timetable moved can be told from one it left alone. */
  rest: Slot[]
  /** The one date it's for, on the day the timetable has it. '' for every week. */
  date: string
  /** Where it is now: a date when it's for one, a day of the week when it's for all. */
  toDate: string
  toDay: number
  /** minutes after midnight */
  start: number
  place: string
}
export interface OwnMove extends Move { id: string }

const whole = (n: unknown, least: number, most: number): n is number => Number.isInteger(n) && (n as number) >= least && (n as number) <= most
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max
const DAY = 1440
/** Minutes a class lasts. Each hour of it ends ten minutes early. */
export const lasts = (m: Pick<Move, 'from' | 'to'>) => (m.to - m.from) * 60 - 10

/** Null if anything is wrong with it. */
export function cleanMove(x: any): Move | null {
  if (!text(x?.code, 40) || !x.code || !isSemester(x.sem) || !['L', 'T', 'P'].includes(x.kind) || !whole(x.section, 0, 999)) return null
  if (!whole(x.day, 0, 5) || !whole(x.from, 0, 16) || !whole(x.to, x.from + 1, 17) || !text(x.room, 120) || !text(x.place, 120)) return null
  if (!Array.isArray(x.rest) || x.rest.length > 60 || !x.rest.every((s: unknown) => Array.isArray(s) && s.length === 2 && whole(s[0], 0, 5) && whole(s[1], 0, 16))) return null
  if (!whole(x.toDay, 0, 6) || !whole(x.start, 0, DAY - 1) || x.start + lasts(x) > DAY) return null
  if (x.date === '' ? x.toDate !== '' : !realDate(x.date) || !realDate(x.toDate) || weekday(x.date) !== x.day || weekday(x.toDate) !== x.toDay) return null
  const { code, sem, kind, section, day, from, to, room, date, toDate, toDay, start } = x
  return { code, sem, kind, section, day, from, to, room, rest: x.rest.map((s: Slot): Slot => [s[0], s[1]]), date, toDate, toDay, start, place: x.place.trim() }
}
/** One per class and date, so moving it again replaces the last move, on every device. */
export const moveId = (m: Pick<Move, 'code' | 'sem' | 'kind' | 'section' | 'day' | 'from' | 'date'>) =>
  [codeKey(m.code), m.sem, m.kind + m.section, m.day, m.from, m.date].join(' ').trim()

/** A move matched to its class. `stale` when the timetable has changed since, so they should be asked which to keep. */
export interface Fit { m: OwnMove; base: Block; stale: boolean }
/** Leaves out moves for another semester, a section they've left, or a class that's no longer in the timetable. */
export function fit(moves: OwnMove[], blocks: Block[], sem: string): Fit[] {
  return moves.flatMap((m) => {
    if (m.sem !== sem) return []
    const mine = blocks.filter((b) => codeKey(b.code) === codeKey(m.code) && b.kind === m.kind && b.section === m.section)
    const same = mine.find((b) => b.day === m.day && b.from === m.from)
    const base = same ?? mine.find((b) => !m.rest.some(([d, h]) => b.day === d && b.from === h))
    return base ? [{ m, base, stale: !same || base.to !== m.to || base.room !== m.room }] : []
  })
}

/** The date in this date's week when the timetable has the class. */
export const dateFor = (day: number, date: string) => addDays(weekOf(date)[0]!, day)
const originOf = (f: Fit, date: string) => dateFor(f.base.day, f.m.date || date)
/** The class where they moved it, for the date it's on now. */
export function placed(f: Fit, date: string): Block {
  const from = f.m.start / 60 - 7
  return { ...f.base, day: weekday(date), from, to: from + f.m.to - f.m.from, room: f.m.place, clash: false, move: f.m, origin: originOf(f, date) }
}

/** Where a class is without any move for one date: where they have it every week, or the timetable's place. `date` is when the timetable has it. */
export function usual(base: Block, date: string, moves: Fit[]): Block {
  const f = moves.find((x) => x.base === base && !x.m.date)
  return f ? placed(f, dateFor(f.m.toDay, date)) : base
}

/** The classes on a date with the moved ones where they are now. A move for one date wins over one for every week. */
export function classesWith(date: string, blocks: Block[], moves: Fit[]): Block[] {
  const day = weekday(date)
  const left = blocks.filter((b) => b.day === day && !moves.some((f) => f.base === b && (!f.m.date || originOf(f, date) === date)))
  const here = moves.filter((f) => f.m.date ? f.m.toDate === date
    : f.m.toDay === day && !moves.some((s) => s.m.date && s.base === f.base && originOf(s, date) === originOf(f, date))).map((f) => placed(f, date))
  const all = [...left, ...here]
  if (!here.length && all.length === blocks.filter((b) => b.day === day).length) return all
  return all.map((b) => ({ ...b, clash: all.some((x) => x !== b && x.from < b.to && b.from < x.to) })).sort((a, b) => a.from - b.from)
}

/** What a new move remembers about the class it's for. */
export function describe(base: Block, blocks: Block[], sem: string): Pick<Move, 'code' | 'sem' | 'kind' | 'section' | 'day' | 'from' | 'to' | 'room' | 'rest'> {
  const { code, kind, section, day, from, to, room } = base
  return { code, sem, kind, section, day, from, to, room, rest: blocks.filter((b) => b !== base && b.id === base.id && b.kind === kind && b.section === section).map((b): Slot => [b.day, b.from]) }
}
