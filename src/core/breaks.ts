import { addDays, say } from './dates'
import { realDate } from './evals'

/**
 * Days with no classes: midsems, compres, a holiday, or someone's own trip.
 *
 * Classes are never deleted. Every screen asks whether a date has classes when it draws, so they come back by
 * themselves once the days are over. Evals and reminders always stay.
 */
export interface Days { /** '' if it wasn't given one */ name: string; first: string; last: string }
/** Set by the owner for everyone. */
export interface SharedBreak extends Days { id: string; version: number }
/** Someone's own. It syncs with their account and nobody else sees it. */
export interface OwnBreak extends Days { id: string }
/** "Show my classes anyway": the id of a shared break this student has turned off for themselves. */
export interface Ignored { id: string }
/** What screens get: why a day has no classes. */
export interface Break extends Days { id: string; everyone: boolean }

const LONGEST = 200

/** What's wrong with the dates, in words fit to show, or '' if nothing is. */
export function badDays(d: { first: unknown; last: unknown }): string {
  if (!realDate(d.first) || !realDate(d.last)) return 'Pick the first and last day.'
  if (d.last < d.first) return 'The last day is before the first.'
  if (d.last > addDays(d.first, LONGEST)) return 'That’s too long. Check the year.'
  return ''
}
/** Null if anything is wrong with it. */
export function cleanDays(x: any): Days | null {
  if (typeof x?.name !== 'string' || x.name.length > 60 || badDays(x)) return null
  return { name: x.name.trim(), first: x.first, last: x.last }
}

/**
 * Everything that hides classes on this date, the ones for everyone first. Classes show again only when this
 * is empty, so with two on one day both have to end.
 */
export function breaksOn(date: string, shared: SharedBreak[], own: OwnBreak[], ignored: Ignored[]): Break[] {
  const off = new Set(ignored.map((i) => i.id))
  const on = (l: (Days & { id: string })[], everyone: boolean) => l.filter((b) => b.first <= date && date <= b.last)
    .sort((a, b) => a.first.localeCompare(b.first) || a.id.localeCompare(b.id))
    .map(({ id, name, first, last }): Break => ({ id, name, first, last, everyone }))
  return [...on(shared.filter((b) => !off.has(b.id)), true), ...on(own, false)]
}

/** "Midsems, no classes", or "No classes, just you" for someone's own days without a name. */
export const breakLabel = (b: Days & { everyone?: boolean }) => (b.name ? `${b.name}, no classes` : b.everyone === false ? 'No classes, just you' : 'No classes')
/** "5 April", "5 to 10 April" or "28 March to 2 April". Years only when they differ. */
export function daysText(d: Pick<Days, 'first' | 'last'>): string {
  const same = (n: number) => d.first.slice(0, n) === d.last.slice(0, n)
  const o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', ...(same(4) ? {} : { year: 'numeric' }) }
  if (same(10)) return say(d.first, o)
  return `${same(7) ? Number(d.first.slice(8)) : say(d.first, o)} to ${say(d.last, o)}`
}
