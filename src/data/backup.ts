import { units } from '../core/account'
import { cleanPlan, type Plan } from '../core/degree'
import { cleanEval, type Eval } from '../core/evals'
import { cleanMarks, hasScores } from '../core/marks'
import { isGrade, isLetter } from '../core/grades'
import { isSemester } from '../core/semesters'
import type { Course } from '../core/types'
import type { Pass } from './passes'

export const BACKUP_VERSION = 2
const MAX_COURSES = 500
const COUNTS = ['core', 'del', 'hel', 'open', 'none']

export const makeBackup = (courses: Course[], evals: Eval[] = [], when = new Date(), passes: Pass[] = [], plan: Plan = {}) =>
  JSON.stringify({ app: 'cg', version: BACKUP_VERSION, savedAt: when.toISOString(), courses, evals, passes: passes.filter((p) => p.pass), plan }, null, 1)

/** Checks everything before anything is written. Throws a message fit to show the student. */
export function readBackup(text: string): Course[] {
  let raw: any
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error("That isn't a backup file from this app.")
  }
  if (raw?.app !== 'cg' || !Array.isArray(raw.courses)) throw new Error("That isn't a backup file from this app.")
  if (!(raw.version <= BACKUP_VERSION)) throw new Error('This backup is from a newer version. Update the app first.')
  if (raw.courses.length > MAX_COURSES) throw new Error('This backup has too many courses to be real.')
  const ids = new Set<string>()
  return raw.courses.map((x: any, i: number): Course => {
    const bad = (what: string) => new Error(`Course ${i + 1} in this backup has a bad ${what}. Nothing was changed.`)
    if (typeof x?.id !== 'string' || !x.id || ids.has(x.id)) throw bad('id')
    ids.add(x.id)
    if (typeof x.code !== 'string' || x.code.length > 40) throw bad('code')
    if (typeof x.title !== 'string' || x.title.length > 200) throw bad('name')
    if (!units(x.units)) throw bad('number of units')
    if (!isSemester(x.sem)) throw bad('semester')
    if (x.grade !== null && !isGrade(x.grade)) throw bad('grade')
    if (x.expected !== undefined && !(isGrade(x.expected) && isLetter(x.expected))) throw bad('expected grade')
    const marks = x.marks === undefined ? null : cleanMarks(x.marks)
    if (x.marks !== undefined && !marks) throw bad('set of marks')
    return { id: x.id, code: x.code, title: x.title, units: x.units, sem: x.sem, grade: x.grade, order: Number.isFinite(x.order) ? x.order : i, ...readPicks(x.picks), ...(COUNTS.includes(x.counts) && { counts: x.counts }), ...(marks && { marks }), ...(x.expected && { expected: x.expected, ...(x.guess === true && { guess: true }) }) }
  })
}

function readPicks(p: any): Pick<Course, 'picks'> {
  const ok = Object.fromEntries(['L', 'T', 'P'].filter((k) => Number.isInteger(p?.[k]) && p[k] > 0).map((k) => [k, p[k]]))
  return Object.keys(ok).length ? { picks: ok } : {}
}

/** Evals in a backup (older backups have none). Any that don't look right are left out. */
export function readEvals(text: string): Eval[] {
  const l = JSON.parse(text)?.evals
  return Array.isArray(l) ? l.slice(0, 1000).flatMap((x) => cleanEval(x) ?? []) : []
}

/** The minor and degree totals in a backup. Older ones have none. */
export const readPlan = (text: string): Plan => cleanPlan(JSON.parse(text)?.plan)

/** What a backup holds, to show before opening it. Read it with readBackup first, which checks it. */
export function aboutBackup(text: string, courses: Course[]): { savedAt: Date | null; courses: number; marks: number } {
  const at = new Date(JSON.parse(text)?.savedAt)
  return { savedAt: isNaN(+at) ? null : at, courses: courses.length, marks: courses.filter((c) => hasScores(c.marks)).length }
}

/** Some courses carry half units. */
export { units as validUnits } from '../core/account'
