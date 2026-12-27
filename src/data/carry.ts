import { codeKey } from '../core/cgpa'
import type { Course } from '../core/types'

/** An ERP sheet has no marks, expected grades or timetable sections, so a fresh import keeps the ones already entered.
 * What a course counts as is kept too, unless the sheet says. */
export function carryOver(old: Course[], fresh: Course[]): Course[] {
  return fresh.map((c) => {
    const was = c.code && old.find((o) => o.sem === c.sem && codeKey(o.code) === codeKey(c.code))
    return was ? { ...c, ...(was.marks && { marks: was.marks }), ...(was.picks && { picks: was.picks }), ...(was.expected && !was.guess && { expected: was.expected }), ...(was.counts && !c.counts && { counts: was.counts }) } : c
  })
}
