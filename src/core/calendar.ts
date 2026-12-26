import type { Break } from './breaks'
import { addDays, addMonths, say, weekOf, weekday } from './dates'
import type { Eval } from './evals'
import type { Block } from './timetable'

/** What the calendar shows and where, for every view. The screens only draw it. */
export const VIEWS = { schedule: 'Schedule', day: 'Day', three: '3 days', week: 'Week', month: 'Month' } as const
export type View = keyof typeof VIEWS
export const TYPES = { class: 'Classes', eval: 'Evals', reminder: 'Reminders' } as const
/** Also the name of its colour. */
export type Type = keyof typeof TYPES
export type Shown = Record<Type, boolean>

/** How someone last left the calendar. Month keeps its own switches, because classes would fill it. */
export interface Prefs { view: View; shown: Shown; month: Shown }
export const NEW_PREFS: Prefs = { view: 'three', shown: { class: true, eval: true, reminder: true }, month: { class: false, eval: true, reminder: true } }
/** Whatever was saved, with anything missing or odd put back to normal. */
export function cleanPrefs(x: any): Prefs {
  const shown = (s: any, d: Shown): Shown => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof s?.[k] === 'boolean' ? s[k] : v])) as Shown
  return { view: Object.hasOwn(VIEWS, x?.view ?? '') ? x.view : NEW_PREFS.view, shown: shown(x?.shown, NEW_PREFS.shown), month: shown(x?.month, NEW_PREFS.month) }
}
export const shownIn = (p: Prefs): Shown => (p.view === 'month' ? p.month : p.shown)
export const flip = (p: Prefs, t: Type): Prefs => {
  const which = p.view === 'month' ? 'month' : 'shown'
  return { ...p, [which]: { ...p[which], [t]: !p[which][t] } }
}

/** Minutes after midnight. `from` is null when it has no time yet, or is for any time that day. */
export type Item = { id: string; from: number | null; to: number } & ({ type: 'class'; block: Block } | { type: 'eval' | 'reminder'; e: Eval })
const DAY = 1440
/** Anything shorter than this, or due at the very end of the day, would be too thin to read or tap. */
const SHORTEST = 30
export const minutes = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3)

function evalItem(e: Eval): Item {
  const from = e.start ? minutes(e.start) : null
  const end = from !== null && e.end > e.start ? minutes(e.end) : (from ?? 0) + 60
  return { id: e.id, type: e.kind === 'Reminder' ? 'reminder' : 'eval', from, to: Math.min(end, DAY), e }
}
/** Hour 1 of the timetable is 8 AM, and classes end ten minutes early. */
const classItem = (b: Block): Item => ({ id: `${b.id} ${b.kind} ${b.day} ${b.from}`, type: 'class', from: (b.from + 7) * 60, to: (b.to + 7) * 60 - 10, block: b })

export interface Source { blocks: Block[]; evals: Eval[]; shown: Shown; /** store.noClasses */ off: (date: string) => Break | null }
/** A day in order, with anything that has no time first. */
export function itemsOn(date: string, s: Source): Item[] {
  const classes = s.shown.class && !s.off(date) ? s.blocks.filter((b) => b.day === weekday(date)).map(classItem) : []
  const evals = s.evals.filter((e) => e.date === date).map(evalItem).filter((i) => s.shown[i.type])
  return [...evals, ...classes].sort((a, b) => (a.from ?? -1) - (b.from ?? -1))
}

export interface Placed { item: Item; top: number; height: number; /** which column, out of how many sharing the space */ column: number; columns: number }
/** Where each timed item goes in a day's column, in minutes. Things at the same time sit side by side. */
export function place(items: Item[]): Placed[] {
  const all = items.filter((i) => i.from !== null).map((item): Placed => {
    const top = Math.min(item.from!, DAY - SHORTEST)
    return { item, top, height: Math.max(item.to - top, SHORTEST), column: 0, columns: 1 }
  }).sort((a, b) => a.top - b.top || b.height - a.height)
  let group: Placed[] = [], ends: number[] = []
  const close = () => { for (const p of group) p.columns = ends.length; group = []; ends = [] }
  for (const p of all) {
    if (ends.every((e) => e <= p.top)) close()
    const free = ends.findIndex((e) => e <= p.top)
    p.column = free < 0 ? ends.length : free
    ends[p.column] = p.top + p.height
    group.push(p)
  }
  close()
  return all
}

/** The days a time view has side by side. Sunday joins the week only when something is on it. */
export function datesIn(view: View, at: string, busy: (date: string) => boolean): string[] {
  if (view === 'three') return [at, addDays(at, 1), addDays(at, 2)]
  if (view === 'week') { const w = weekOf(at); return busy(w[6]!) || at === w[6] ? w : w.slice(0, 6) }
  return [at]
}
/** Where a swipe goes. */
export const step = (view: View, at: string, n: number) =>
  view === 'month' ? addMonths(at.slice(0, 8) + '01', n) : addDays(at, n * (view === 'week' ? 7 : view === 'three' ? 3 : 1))

/** The time at the top when a view opens: this hour if today is on it, or else the first thing. */
export function opensAt(dates: string[], days: Item[][], now: { date: string; time: string }): number {
  if (dates.includes(now.date)) return Math.floor(minutes(now.time) / 60) * 60
  const first = days.flat().flatMap((i) => i.from ?? [])
  return first.length ? Math.floor(Math.min(...first) / 60) * 60 : 8 * 60
}

/** The strips over days with no classes: `from` and `to` are places in `dates`, both included. */
export function strips(dates: string[], off: Source['off']): { b: Break; from: number; to: number }[] {
  const out: { b: Break; from: number; to: number }[] = []
  dates.forEach((d, i) => {
    const b = off(d), last = out.at(-1)
    if (!b) return
    if (last && last.b.id === b.id && last.to === i - 1) last.to = i
    else out.push({ b, from: i, to: i })
  })
  return out
}

export interface Listed { date: string; /** set where days with no classes begin */ b: Break | null; items: Item[] }
/** The schedule: every day from `from` to `to` that has something on it. */
export function schedule(from: string, to: string, s: Source): Listed[] {
  const out: Listed[] = []
  let before: string | undefined
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const b = s.off(date), items = itemsOn(date, s)
    const starts = b && b.id !== before ? b : null
    before = b?.id
    if (starts || items.length) out.push({ date, b: starts, items })
  }
  return out
}

export const isOver = (i: Item, date: string, now: { date: string; time: string }) =>
  date < now.date || (date === now.date && ((i.type === 'reminder' && !!i.e.done) || (i.from !== null && i.to <= minutes(now.time))))

/** "March", "Monday, 15 March". The year only when it isn't this one. */
export const heading = (view: View, at: string, today: string) =>
  say(at, { ...(view === 'day' ? { weekday: 'long', day: 'numeric' } : {}), month: 'long', ...(at.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) })

/** A course's next few classes, for "when is the quiz?". Skips days with no classes. */
export function nextClasses(course: string, blocks: Block[], off: Source['off'], now: { date: string; time: string }, count = 5): { date: string; block: Block }[] {
  const mine = blocks.filter((b) => b.id === course)
  const out: { date: string; block: Block }[] = []
  for (let i = 0; mine.length && i < 120 && out.length < count; i++) {
    const date = addDays(now.date, i)
    if (!off(date)) for (const block of mine) if (block.day === weekday(date) && (i || (block.from + 7) * 60 > minutes(now.time))) out.push({ date, block })
  }
  return out.slice(0, count)
}

/** What hiding classes on these days would do, said before anyone saves it. */
export function effectOf(first: string, last: string, s: Source): { classes: number; evals: Eval[]; /** the next day with classes, or null */ back: string | null } {
  const on = (d: string) => (s.off(d) ? 0 : s.blocks.filter((b) => b.day === weekday(d)).length)
  let classes = 0
  for (let d = first; d <= last; d = addDays(d, 1)) classes += on(d)
  const later = Array.from({ length: 120 }, (_, i) => addDays(last, i + 1))
  return { classes, evals: s.evals.filter((e) => e.date >= first && e.date <= last), back: later.find(on) ?? null }
}
