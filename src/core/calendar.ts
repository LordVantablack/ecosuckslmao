import type { Break } from './breaks'
import { addDays, addMonths, say, weekOf } from './dates'
import { timeText, type Eval } from './evals'
import type { SharedEval } from './shared'
import { classesWith, type Fit } from './moves'
import { blockKey, clock, endMin, startMin, type Block } from './timetable'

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
const classItem = (b: Block): Item => ({ id: blockKey(b), type: 'class', from: startMin(b), to: endMin(b), block: b })

export interface Source { blocks: Block[]; /** classes they moved, from `fit` */ moves?: Fit[]; evals: Eval[]; shown: Shown; /** store.noClasses */ off: (date: string) => Break | null; /** the last day these classes are for, or '' */ until?: string }
/** The classes that really happen on a date, whether or not they're switched on. */
export const classesOn = (date: string, s: Pick<Source, 'blocks' | 'moves' | 'until'> & { off: (date: string) => unknown }): Block[] =>
  (s.until && date > s.until) || s.off(date) ? [] : classesWith(date, s.blocks, s.moves ?? [])
/** A day in order, with anything that has no time first. */
export function itemsOn(date: string, s: Source): Item[] {
  const classes = s.shown.class ? classesOn(date, s).map(classItem) : []
  const evals = s.evals.filter((e) => e.date === date).map(evalItem).filter((i) => s.shown[i.type])
  return [...evals, ...classes].sort((a, b) => (a.from ?? -1) - (b.from ?? -1))
}

export interface Placed { item: Item; top: number; height: number; /** which column, out of how many sharing the space */ column: number; columns: number }
/** Where each timed item goes in a day's column, in minutes. Things at the same time sit side by side. */
export function place(items: Item[]): Placed[] {
  const all = items.filter((i) => i.from !== null).map((item): Placed => {
    const top = Math.min(item.from!, DAY - SHORTEST)
    // A class fills its whole hour, though it ends ten minutes before.
    return { item, top, height: Math.max(item.to + (item.type === 'class' ? 10 : 0) - top, SHORTEST), column: 0, columns: 1 }
  }).sort((a, b) => a.top - b.top || +(b.item.type === 'class') - +(a.item.type === 'class') || b.height - a.height) // evals go beside a class, not under it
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
export function nextClasses(course: string, s: Pick<Source, 'blocks' | 'moves' | 'off' | 'until'>, now: { date: string; time: string }, count = 5): { date: string; block: Block }[] {
  const out: { date: string; block: Block }[] = []
  for (let i = 0; i < 120 && out.length < count; i++) {
    const date = addDays(now.date, i)
    for (const block of classesOn(date, s)) if (block.id === course && (i || startMin(block) > minutes(now.time))) out.push({ date, block })
  }
  return out.slice(0, count)
}

/** What hiding classes on these days would do, said before anyone saves it. */
export function effectOf(first: string, last: string, s: Source): { classes: number; evals: Eval[]; /** the next day with classes, or null */ back: string | null } {
  const on = (d: string) => classesOn(d, s).length
  let classes = 0
  for (let d = first; d <= last; d = addDays(d, 1)) classes += on(d)
  const later = Array.from({ length: 120 }, (_, i) => addDays(last, i + 1))
  return { classes, evals: s.evals.filter((e) => e.date >= first && e.date <= last), back: later.find(on) ?? null }
}

const WORDS: Record<Eval['kind'], string> = { Quiz: 'Quiz', Midsem: 'Midsem', Compre: 'Compre', Lab: 'Lab test', Assignment: 'Assignment', Project: 'Project', Reminder: 'Reminder' }
export const kindWord = (k: Eval['kind']) => WORDS[k]
/** "Quiz 2", for beside a course's name. */
export const shortName = (e: Pick<Eval, 'title' | 'kind'>) => e.title || WORDS[e.kind]
/** "Databases quiz 2" */
export function fullName(e: Pick<Eval, 'title' | 'kind' | 'code'>, course: string): string {
  const name = shortName(e)
  return e.code && e.kind !== 'Reminder' ? `${course || e.code} ${/^[A-Z][a-z]/.test(name) ? name[0]!.toLowerCase() + name.slice(1) : name}` : name
}

/** "4:00 to 5:00 PM", or "11:00 AM to 1:00 PM" */
export function spanText(from: number, to: number): string {
  const t = (m: number) => clock(Math.floor(m / 60) % 24, m % 60)
  return `${from < 720 === to < 720 ? t(from).slice(0, -3) : t(from)} to ${t(to)}`
}
export const evalTime = (e: Eval) => (e.start && e.end ? spanText(minutes(e.start), minutes(e.end)) : e.start && e.kind === 'Assignment' ? `Due ${timeText(e)}` : timeText(e))
export const CLASS_WORDS: Record<Block['kind'], string> = { L: 'Lecture', T: 'Tutorial', P: 'Lab' }

/** A course's name for a narrow column: "Data Str.", "Micropro.", "Maths III". */
export function brief(title: string): string {
  const FITS = 11
  const name = title.replace(/^(principles|introduction|fundamentals|elements|foundations|basics) (of|to) /i, '').replace(/\bmathematics\b/i, 'Maths')
  if (name.length <= FITS) return name
  const words = name.split(/[\s,/]+/).filter((w) => !/^(of|for|in|and|the|to|with|&)$/i.test(w))
  const first = words[0]!.length > 10 ? `${words[0]!.slice(0, 8)}.` : words[0]!
  const next = words[1] ?? ''
  const cut = next.length > 4 ? `${next.slice(0, 3)}.` : next
  return next && first.length + cut.length < FITS ? `${first} ${cut}` : first
}
/** "Submit lab record" as "Lab record", where every letter counts. */
export function briefTask(title: string): string {
  const rest = title.replace(/^(submit|finish|complete|do|start|write|send|print) (the |my )?/i, '')
  return rest.includes(' ') ? rest[0]!.toUpperCase() + rest.slice(1) : title
}

/** How many of a day's things fit in a month cell. If some don't, a line saying "+2" needs room too. */
export function fit(heights: number[], room: number, more: number, gap: number): number {
  let used = 0, n = 0
  for (; n < heights.length; n++) {
    const next = used + heights[n]! + gap
    if (next + (n < heights.length - 1 ? more : 0) > room) break
    used = next
  }
  return n
}

/** What moved since they last looked. */
export function moved(e: Eval & Partial<Pick<SharedEval, 'was'>>): 'Room changed' | 'Time changed' | 'Time and room changed' | null {
  if (!e.was) return null
  const room = e.was.place !== e.place, time = e.was.date !== e.date || e.was.start !== e.start || e.was.end !== e.end
  return room && time ? 'Time and room changed' : room ? 'Room changed' : time ? 'Time changed' : null
}
