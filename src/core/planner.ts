import { cgpa, codeKey, countedAttempts, sgpa, show, tally, withExpected, type Tally } from './cgpa'
import { isLetter } from './grades'
import { SEMESTERS, semRank } from './semesters'
import { taking } from './taking'
import type { Course } from './types'

export interface PlanInput {
  courses: Course[]
  /** The semester being planned. Its ungraded courses are what's still open. */
  sem: string
  /** e.g. 8.5 */
  target: number
}
export type Plan =
  | { kind: 'nothing' }
  | {
      kind: 'possible' | 'impossible' | 'safe'
      /** Average grade point needed over the open courses. */
      needed: number
      /** The CGPA with an A, and with an E, in all of them. */
      best: Tally
      worst: Tally
    }

const EPS = 1e-9

export function plan({ courses, sem, target }: PlanInput): Plan {
  const open = courses.filter((c) => c.sem === sem && isOpen(c))
  if (open.length === 0) return { kind: 'nothing' }
  const base = baseWithout(courses, open)
  const left = open.reduce((n, c) => n + c.units, 0)
  const units = base.units + left
  const need = target * units - base.points
  const at = (point: number): Tally => ({ points: base.points + left * point, units })
  const kind = need > left * 10 + EPS ? 'impossible' : need <= left * 2 + EPS ? 'safe' : 'possible'
  return { kind, needed: need / left, best: at(10), worst: at(2) }
}

/** What already counts, leaving out grades that the open courses will replace. */
function baseWithout(courses: Course[], open: Course[]): Tally {
  // A repeat replaces its old grade, so the old one can't count in the base.
  const replaced = new Set(open.map((c) => codeKey(c.code)).filter(Boolean))
  return tally(countedAttempts(courses).filter((c) => !replaced.has(codeKey(c.code))))
}

/**
 * The SGPA this semester has to end on for the CGPA to reach the target, counting any
 * grades already in. Above 10 is out of reach. Null if the semester has no courses to grade.
 */
export function sgpaFor({ courses, sem, target }: PlanInput): number | null {
  const now = courses.filter((c) => c.sem === sem && (isOpen(c) || (isLetter(c.grade) && c.units > 0)))
  const units = now.reduce((n, c) => n + c.units, 0)
  if (!units) return null
  const base = baseWithout(courses.filter((c) => !now.includes(c)), now)
  return (target * (base.units + units) - base.points) / units
}

/**
 * Where the student's own expected grades lead. The app never fills in the blank ones or
 * says what could go there: that depends on marks only the student can judge.
 */
export interface Outlook {
  /** courses still blank */
  blank: Course[]
  /** what this semester's real and expected grades average so far */
  picked: Tally
  /** the CGPA they lead to, and whether that reaches the target. Null while any are blank. */
  end: { cgpa: Tally; reached: boolean } | null
}

export function outlook({ courses, sem, target }: PlanInput): Outlook | null {
  const open = courses.filter((c) => c.sem === sem && isOpen(c))
  if (!open.length) return null
  const blank = open.filter((c) => !c.expected)
  // Other semesters' expected grades aren't part of this one's plan.
  const all = withExpected(courses.filter((c) => c.sem === sem || c.grade !== null))
  const end = cgpa(all)
  // Reached means the number on the ERP says so, so it's compared as it's shown.
  return { blank, picked: sgpa(all, sem), end: blank.length ? null : { cgpa: end, reached: Number(show(end)) + EPS >= target } }
}

const isOpen = (c: Course) => c.grade === null && c.units > 0
const latest = (cs: Course[]) => cs.reduce<string | null>((a, c) => (a === null || semRank(c.sem) > semRank(a) ? c.sem : a), null)

/** The semester to plan: the latest one still waiting for a grade, else the latest one with courses. */
export const currentSem = (courses: Course[]): string | null => latest(courses.filter(isOpen)) ?? latest(courses)

export interface Later {
  /** Semesters after the one being planned. */
  sems: number
  /** Units in each. */
  units: number
}

/** A starting guess the student can change: up to 4-2 (5-2 for a fifth-year), at their usual load. */
export function guessLater(courses: Course[], sem: string): Later {
  const last = courses.some((c) => c.sem[0] === '5') ? '5-2' : '4-2'
  const regular = SEMESTERS.filter((s) => s[0] !== 'S')
  const sems = regular.filter((s) => semRank(s) > semRank(sem) && semRank(s) <= semRank(last)).length
  const loads = regular.map((s) => courses.filter((c) => c.sem === s && taking(c)).reduce((n, c) => n + c.units, 0)).filter((n) => n > 0)
  return { sems, units: loads.length ? Math.round(loads.reduce((a, b) => a + b) / loads.length) : 20 }
}

/** What the student has set for planning further ahead. Anything missing uses `guessLater`. */
export interface Beyond extends Partial<Later> { target?: number }
/** Keeps only the numbers that make sense. */
export function cleanBeyond(x: any): Beyond {
  const ok = (v: unknown, lo: number, hi: number) => typeof v === 'number' && v >= lo && v <= hi
  return {
    ...(ok(x?.target, 0, 10) && { target: x.target }),
    ...(ok(x?.sems, 0, 10) && Number.isInteger(x.sems) && { sems: x.sems }),
    ...(ok(x?.units, 1, 40) && { units: x.units }),
  }
}

export interface LongPlan {
  kind: 'nothing' | 'possible' | 'impossible' | 'safe'
  /** Average needed from now on, over this semester's open courses and every later unit. */
  needed: number
  /** CGPA at the end with straight As from here. */
  best: Tally
}

/** The same question as `plan`, asked of every semester left and not just this one. */
export function planBeyond({ courses, sem, target }: PlanInput, later: Later): LongPlan {
  const open = courses.filter((c) => c.sem === sem && isOpen(c))
  const base = baseWithout(courses, open)
  const left = open.reduce((n, c) => n + c.units, 0) + later.sems * later.units
  const best = { points: base.points + left * 10, units: base.units + left }
  if (left <= 0) return { kind: 'nothing', needed: 0, best }
  const need = target * best.units - base.points
  return { kind: need > left * 10 + EPS ? 'impossible' : need <= left * 2 + EPS ? 'safe' : 'possible', needed: need / left, best }
}

/** The regular semesters after one, up to 5-2. */
export const laterSems = (sem: string) => SEMESTERS.filter((s) => s[0] !== 'S' && semRank(s) > semRank(sem))

/** The CGPA after each semester on the way to the target, if every one of them has the average `planBeyond` gives. */
export function pathTo(input: PlanInput, later: Later): { sem: string; cgpa: number }[] {
  const { needed } = planBeyond(input, later)
  const open = input.courses.filter((c) => c.sem === input.sem && isOpen(c))
  const { points, units } = baseWithout(input.courses, open)
  const now = open.reduce((n, c) => n + c.units, 0)
  const steps = [...(now ? [{ sem: input.sem, units: now }] : []), ...laterSems(input.sem).slice(0, later.sems).map((sem) => ({ sem, units: later.units }))]
  let p = points, u = units
  return steps.map((s) => { p += needed * s.units; u += s.units; return { sem: s.sem, cgpa: p / u } })
}
