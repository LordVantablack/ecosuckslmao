import { say } from '../core/dates'
import { nowParts } from '../core/evals'
import { isOut } from '../core/home'
import { clock, examClashes } from '../core/timetable'
import type { Course } from '../core/types'
import { term } from './term.svelte'

const list = new Intl.ListFormat('en', { type: 'conjunction' })
/** A line for each set of these courses with exams at the same time, by code, since names can be long. Nothing until the semester's timetable is out. */
export function clashesIn(courses: Pick<Course, 'code'>[], sem: string): string[] {
  if (!isOut(term.name, term.until, sem, nowParts().date)) return []
  const lines = new Map<string, string[]>()
  for (const g of examClashes(courses.flatMap((c) => { const offering = term.find(c.code); return offering ? [{ code: c.code, offering }] : [] }))) {
    const [date, start] = g[0]!.exam, same = g.every((r) => r.name === g[0]!.name)
    const at = `${say(date, { day: 'numeric', month: 'long' })}, ${clock(+start!.slice(0, 2), +start!.slice(3))}`
    const who = list.format(g.map((r) => (same ? r.code : `${r.code} ${r.name.toLowerCase()}`)).sort())
    lines.set(who, [...(lines.get(who) ?? []), same ? `${g[0]!.name.toLowerCase()} on ${at}` : at])
  }
  // The midsems and compres of two courses often clash together, so they share a line.
  return [...lines].map(([who, when]) => `${who} clash: ${when.join(', and ')}.`)
}
