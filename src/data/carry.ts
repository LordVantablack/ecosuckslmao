import { codeKey, isGuess } from '../core/cgpa'
import { hasScores } from '../core/marks'
import type { Course } from '../core/types'

/** An ERP sheet has no marks, expected grades or timetable sections, so a fresh import keeps the ones already entered.
 * What a course counts as is kept too, unless the sheet says. */
export function carryOver(old: Course[], fresh: Course[]): Course[] {
  return fresh.map((c) => {
    const was = c.code && old.find((o) => o.sem === c.sem && codeKey(o.code) === codeKey(c.code))
    return was ? { ...c, ...(was.marks && { marks: was.marks }), ...(was.picks && { picks: was.picks }), ...(was.expected && !was.guess && { expected: was.expected }), ...(was.counts && !c.counts && { counts: was.counts }) } : c
  })
}

/** Courses the app filled in that nobody has touched. The sheet is someone's whole history, so once it's in these are wrong wherever they are. */
export const untouched = (old: Course[], fresh: Course[]) => old.filter((c) => isGuess(c) && !hasScores(c.marks) && !fresh.some((f) => f.sem === c.sem))
/** Every course after an import: the sheet's, then what was already in semesters it doesn't have. */
export function imported(old: Course[], fresh: Course[]): Course[] {
  const gone = new Set(untouched(old, fresh))
  const keep = old.filter((c) => !gone.has(c) && !fresh.some((f) => f.sem === c.sem))
  const base = Math.max(0, ...keep.map((c) => c.order))
  return [...keep, ...carryOver(old, fresh).map((c) => ({ ...c, order: base + c.order }))]
}
