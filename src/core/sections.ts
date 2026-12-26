import { DAYS, chosen, clock, kindsOf, undecided, week, type Kind, type Picks, type Section, type Slot, type Taken } from './timetable'

/** One choice on "Set up timetable": a course's lecture, tutorial or practical that has several sections. */
export interface Choice { id: string; code: string; title: string; kind: Kind; options: Section[] }

export const choices = (taken: Taken[]): Choice[] => taken.flatMap((t) => kindsOf(t.offering).flatMap((kind) => {
  const options = t.offering.s.filter((s) => s[0] === kind)
  return options.length > 1 ? [{ id: t.id, code: t.code, title: t.offering.t, kind, options }] : []
}))
/** Courses, or parts of one, that need no choice. */
export const filled = (taken: Taken[]) => taken.flatMap((t) => {
  const all = kindsOf(t.offering), one = all.filter((k) => t.offering.s.filter((s) => s[0] === k).length === 1)
  return one.length ? [{ id: t.id, code: t.code, kinds: one, whole: one.length === all.length }] : []
})
/** How many choices are still open, with these picks. */
export const open = (taken: Taken[]) => taken.reduce((n, t) => n + undecided(t.offering, t.picks).length, 0)

/** Hour 1 is 8 AM. The end is on the hour, as people say it: a two-hour lab is "2 to 4 PM". */
const hour = (h: number) => clock(h + 7, 0).replace(':00', '')
function hours(from: number, to: number) {
  const a = hour(from), b = hour(to)
  return to - from === 1 ? a : a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)} to ${b}` : `${a} to ${b}`
}
/** "Mon, Wed, Fri, 10 AM", or "Mon, 10 AM and Thu, 2 to 4 PM" */
export function slotsText(slots: Slot[]): string {
  if (!slots.length) return 'Time not listed'
  const by = new Map<string, number[]>()
  for (const d of [...new Set(slots.map((s) => s[0]))].sort()) {
    const h = slots.filter((s) => s[0] === d).map((s) => s[1]).sort((a, b) => a - b)
    const runs: [number, number][] = []
    for (const x of h) { const last = runs.at(-1); if (last && last[1] === x) last[1] = x + 1; else runs.push([x, x + 1]) }
    const k = runs.map((r) => hours(...r)).join(' and ')
    by.set(k, [...(by.get(k) ?? []), d])
  }
  return [...by].map(([t, d]) => `${d.map((x) => DAYS[x]).join(', ')}, ${t}`).join('; ')
}

export interface Clash { code: string; kind: Kind; day: number; hour: number }
/** The first class this section would overlap, given everything else picked. */
export function clashOf(taken: Taken[], id: string, s: Section): Clash | null {
  const others = week(taken).filter((b) => !(b.id === id && b.kind === s[0]))
  for (const [day, h] of [...s[3]].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    const b = others.find((x) => x.day === day && x.from <= h && h < x.to)
    if (b) return { code: b.code, kind: b.kind, day, hour: h }
  }
  return null
}
export const clashAt = (c: Clash) => `${DAYS[c.day]} at ${hour(c.hour)}`

/** Tapping a picked section again clears it. */
export function toggle(picks: Picks, kind: Kind, n: number): Picks {
  const { [kind]: was, ...rest } = picks
  return was === n ? rest : { ...rest, [kind]: n }
}
export const picked = (t: Taken, kind: Kind) => chosen(t.offering, t.picks).find((s) => s[0] === kind)
