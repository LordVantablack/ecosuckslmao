import { addDays, say, weekday } from './dates'
import { isPast, type Eval } from './evals'
import { undecided, type Block, type Kind, type Taken } from './timetable'

/** What Home shows, worked out from the week, the evals and the time. Nothing here is stored. */
export interface Now { date: string; time: string }
export type Lead =
  | { type: 'class'; block: Block; date: string; status: string; /** how much of it is over, 0 to 1, while it's on */ over: number | null }
  | { type: 'eval'; e: Eval; date: string; status: string }
export type Row = { type: 'class'; block: Block } | { type: 'clash'; blocks: Block[] } | { type: 'free'; from: number; to: number }
export interface Home<R> {
  lead: Lead | null
  /** 'Later today', 'Also tomorrow' and so on, or '' when there's nothing to list */
  title: string
  rows: Row[]
  /** classes already over today */
  done: Block[]
  /** the record that hides today's classes, if there is one */
  hidden: R | null
  /** small text beside the date, or '' */
  aside: string
  coming: Eval[]
}
export interface HomeInput<R> {
  blocks: Block[]
  /** in date order, as allEvals gives them */
  evals: Eval[]
  /** The Calendar's rule: what hides classes on this date, or null. */
  hidden: (date: string) => R | null
  /** the last day this timetable is for, or '' */
  until: string
  /** how many evals to list under Coming up */
  most?: number
  /** how many days ahead an eval may be and still lead. Any number if left out */
  within?: number
  /** a class still has no section, so an hour that looks free may not be */
  open?: boolean
}

const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3)
/** Hour 1 starts at 8:00, and classes end 10 minutes before the hour. In minutes since midnight. */
export const startMin = (b: Block) => (b.from + 7) * 60
export const endMin = (b: Block) => (b.to + 7) * 60 - 10
/** Long enough to get past a semester break or a run of holidays. */
const AHEAD = 60

export function home<R>(now: Now, { blocks, evals, hidden, until, most = 4, within = Infinity, open = false }: HomeInput<R>): Home<R> {
  const at = mins(now.time)
  const on = (d: string) => ((until && d > until) || hidden(d) ? [] : blocks.filter((b) => b.day === weekday(d)))
  const today = on(now.date)
  const left = today.filter((b) => endMin(b) > at)
  const done = today.filter((b) => endMin(b) <= at)
  const ahead = evals.filter((e) => !isPast(e, now))
  // Your own reminders are listed, but only a class or an eval leads.
  const exams = ahead.filter((e) => e.kind !== 'Reminder')
  const timed = exams.find((e) => e.date === now.date && e.start)

  let lead: Lead | null = null
  let day = now.date
  let list = left
  if (timed && (!left[0] || mins(timed.start) <= startMin(left[0]))) lead = { type: 'eval', e: timed, date: now.date, status: soon(mins(timed.start) - at, timed.end ? mins(timed.end) - at : null) ?? 'Today' }
  else if (left[0]) lead = classLead(left[0], now.date, now)
  else {
    const next = Array.from({ length: AHEAD }, (_, i) => addDays(now.date, i + 1)).find((d) => on(d).length)
    const e = exams[0] && gap(exams[0].date, now.date) <= within ? exams[0] : undefined
    list = next ? on(next) : []
    // An eval leads on the day it shares with classes, so tomorrow's quiz isn't hidden behind a 9 AM lecture.
    if (e && (!next || e.date <= next)) {
      lead = { type: 'eval', e, date: e.date, status: inDays(e.date, now.date) }
      if (next !== e.date) list = []
    } else if (next) lead = classLead(list[0]!, next, now)
    day = lead?.date ?? now.date
  }

  const first = lead?.type === 'class' ? lead.block : null
  const busy = ahead.filter((e) => e.date === day && e.start)
  const rows = rowsOf(list, first, busy, !open)
  const title = !rows.length ? '' : day === now.date ? 'Later today' : first ? `Also ${dayName(day, now.date, false)}` : `${dayName(day, now.date, true)}’s classes`
  const h = hidden(now.date)
  return {
    lead, title, rows, done, hidden: h,
    aside: h || !blocks.length ? '' : !today.length ? 'No classes today' : !left.length ? 'Classes over' : '',
    coming: ahead.filter((e) => !(lead?.type === 'eval' && lead.e.id === e.id)).slice(0, most),
  }
}

function classLead(block: Block, date: string, now: Now): Lead {
  const at = mins(now.time), a = startMin(block), b = endMin(block), today = date === now.date
  return {
    type: 'class', block, date,
    status: today ? soon(a - at, b - at) ?? 'Next class, today' : `Next class, ${dayName(date, now.date, false)}`,
    over: today && at >= a ? (at - a) / (b - a) : null,
  }
}

/** "Starts in 12 minutes" or "On now, 25 minutes left". Null when it's hours away, so there's nothing to count down. */
function soon(toStart: number, toEnd: number | null): string | null {
  if (toStart <= 0) return toEnd === null ? 'On now' : `On now, ${span(toEnd)} left`
  return toStart < 180 ? `Starts in ${span(toStart)}` : null
}
function span(m: number) {
  const h = Math.floor(m / 60), r = m % 60
  return [h && `${h} ${h === 1 ? 'hour' : 'hours'}`, (r || !h) && `${r} ${r === 1 ? 'minute' : 'minutes'}`].filter(Boolean).join(' ')
}

const gap = (d: string, from: string) => (Date.parse(d) - Date.parse(from)) / 86400000
/** "Tomorrow", "Thursday", or "12 April" once a weekday alone could be misread. */
export function dayName(d: string, today: string, capital = true) {
  const n = gap(d, today)
  if (n === 0) return capital ? 'Today' : 'today'
  if (n === 1) return capital ? 'Tomorrow' : 'tomorrow'
  return n < 7 ? say(d, { weekday: 'long' }) : say(d, { day: 'numeric', month: 'long' })
}
/** "Tomorrow" or "In 4 days" */
export function inDays(d: string, today: string) {
  const n = gap(d, today)
  return n < 2 ? dayName(d, today) : `In ${n} days`
}

/**
 * The classes under the top block. Ones that overlap are grouped, with the leading class among them
 * if it's part of the overlap. Free hours between the listed classes get a row, unless an eval falls in them.
 */
function rowsOf(list: Block[], lead: Block | null, evals: Eval[], gaps: boolean): Row[] {
  const rows: Row[] = []
  let end = 0
  for (let i = 0; i < list.length; ) {
    const group = [list[i++]!]
    let to = group[0]!.to
    while (i < list.length && list[i]!.from < to) { to = Math.max(to, list[i]!.to); group.push(list[i++]!) }
    const from = group[0]!.from
    if (gaps && rows.length && from > end && !evals.some((e) => mins(e.start) < (from + 7) * 60 && mins(e.end || e.start) >= (end + 7) * 60)) rows.push({ type: 'free', from: end, to: from })
    end = Math.max(end, to)
    if (group.length > 1) rows.push({ type: 'clash', blocks: group })
    else if (group[0] !== lead) rows.push({ type: 'class', block: group[0]! })
  }
  return rows
}

// --- before there are any classes to show -------------------------------------
/** Whether this timetable is the one for the student's semester, and still running. Its term reads "2026-27, second semester". */
export function isOut(term: string, until: string, sem: string, today: string): boolean {
  const m = /^(20\d\d)-\d\d, (first|second) semester$/.exec(term)
  if (!m || (until && today > until)) return false
  const year = +today.slice(0, 4) - (+today.slice(5, 7) >= 7 ? 0 : 1)
  return +m[1]! === year && (m[2] === 'first' ? '1' : '2') === sem.split('-')[1]
}
/** The classes still waiting for a section, in the order the courses are in. */
export const waiting = (taken: Taken[]): { id: string; code: string; kind: Kind }[] =>
  taken.flatMap((t) => undecided(t.offering, t.picks).map((kind) => ({ id: t.id, code: t.code, kind })))
/** "second semester 2026-27", the one to wait for */
export function termName(sem: string, today: string) {
  const year = +today.slice(0, 4) - (+today.slice(5, 7) >= 7 ? 0 : 1)
  return `${sem.split('-')[1] === '1' ? 'first' : 'second'} semester ${year}-${String(year + 1).slice(2)}`
}
/**
 * - `none`: no timetable for this semester yet
 * - `ask`: it's out, and nothing has been picked or skipped
 * - `ready`: show the classes, with any that still need a section
 */
export function stage(out: boolean, taken: Taken[], skipped: boolean): 'none' | 'ask' | 'ready' {
  if (!out) return 'none'
  return skipped || !waiting(taken).length || taken.some((t) => Object.keys(t.picks).length) ? 'ready' : 'ask'
}

// --- names --------------------------------------------------------------------
/** "Databases lab", "Databases tutorial", or just "Databases" for a lecture. */
export const className = (title: string, kind: Kind) =>
  kind === 'L' ? title : kind === 'T' ? `${title} tutorial` : /\blab(oratory)?\b/i.test(title) ? title : `${title} lab`
/** "Data Structures midsem", with the course's name in place of its code. */
export const evalName = (e: Eval, title: string) =>
  (e.kind === 'Reminder' || !title ? e.title || e.kind : `${title} ${e.title || e.kind.toLowerCase()}`).replace(/ (\d+)$/, '\u00a0$1') // keeps "Quiz 2" on one line
