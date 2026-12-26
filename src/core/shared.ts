import { codeKey } from './cgpa'
import type { Eval } from './evals'

/** An eval someone posted for everyone in the course. */
export interface SharedEval extends Eval { version: number; by: string; at: number; /** only sent to people who can edit it */ flags?: number }
export const isShared = (e: Eval): e is SharedEval => 'version' in e
export type SharedPost = SharedEval | { id: string; version: number; deleted: true }

/**
 * Your evals plus the shared ones for your courses. Pass the result to allEvals.
 * If you'd added your own details to an exam that now has a shared post, it shows once:
 * the time and place are the shared ones, and your note, links and alerts are kept.
 */
export function withShared(mine: Eval[], shared: SharedEval[], codes: string[]): (Eval | SharedEval)[] {
  const my = new Set(codes.map(codeKey))
  const own = new Map(mine.filter((e) => e.exam).map((e) => [e.exam, e]))
  const used = new Set<Eval>()
  const theirs = shared.filter((s) => my.has(codeKey(s.code))).map((s) => {
    const e = s.exam ? own.get(s.exam) : undefined
    if (!e) return { ...s, alerts: s.alerts.length ? s.alerts : [1440, 60] }
    used.add(e)
    const note = [s.note, e.note !== s.note && e.note].filter(Boolean).join('\n\n')
    return { ...s, start: s.start || e.start, end: s.start ? s.end : e.end, place: s.place || e.place, note, link: s.link || e.link, seatLink: s.seatLink || e.seatLink, alerts: e.alerts }
  })
  return [...mine.filter((e) => !used.has(e)), ...theirs]
}
