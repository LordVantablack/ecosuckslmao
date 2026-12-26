import { cgpa, codeKey, countedAttempts, show, tally, withExpected, type Tally } from './cgpa'
import { LETTERS, POINTS, isLetter } from './grades'
import { SEMESTERS, semRank } from './semesters'
import type { Course, Letter } from './types'

export interface PlanInput {
  courses: Course[]
  /** The semester being planned. Its ungraded courses are what we solve for. */
  sem: string
  /** e.g. 8.5 */
  target: number
  /** Grades the student expects, by course id. */
  pinned?: Record<string, Letter>
}
/** Ways to get there, only ever shown as examples. steady: similar grades. small/big: high grades elsewhere so the small/big courses can slip. */
export type Strategy = 'steady' | 'small' | 'big'
export interface PlanOption {
  strategy: Strategy
  grades: Record<string, Letter>
  cgpa: Tally
}
export type Plan =
  | { kind: 'nothing' }
  | {
      kind: 'possible' | 'impossible' | 'safe'
      /** Average grade point needed over the courses not pinned. */
      needed: number
      best: Tally
      worst: Tally
      options: PlanOption[]
    }

const EPS = 1e-9

export function plan({ courses, sem, target, pinned = {} }: PlanInput): Plan {
  const open = courses.filter((c) => c.sem === sem && isOpen(c))
  if (open.length === 0) return { kind: 'nothing' }

  const base = baseWithout(courses, open)
  const free: Course[] = []
  for (const c of open) {
    const p = pinned[c.id]
    if (p) {
      base.points += c.units * POINTS[p]
      base.units += c.units
    } else free.push(c)
  }

  const freeUnits = free.reduce((n, c) => n + c.units, 0)
  const units = base.units + freeUnits
  const need = target * units - base.points
  const at = (points: number): Tally => ({ points: base.points + points, units })
  const best = at(freeUnits * 10)
  const worst = at(freeUnits * 2)
  const needed = freeUnits ? need / freeUnits : 0
  const common = { needed, best, worst }

  if (need > freeUnits * 10 + EPS) return { kind: 'impossible', ...common, options: [] }
  if (need <= freeUnits * 2 + EPS) return { kind: 'safe', ...common, options: [] }

  const options: PlanOption[] = []
  const seen = new Set<string>()
  const light = [...free].sort((a, b) => a.units - b.units)
  const heavy = [...light].reverse()
  const tries: [Strategy, Record<string, Letter>][] = [
    ['steady', steady(heavy, need)],
    ['small', easeOff(light, need)],
    ['big', easeOff(heavy, need)],
  ]
  for (const [strategy, found] of tries) {
    const key = free.map((c) => found[c.id]).join()
    if (seen.has(key)) continue
    seen.add(key)
    options.push({ strategy, grades: { ...pick(open, pinned), ...found }, cgpa: at(sum(free, found)) })
  }
  return { kind: 'possible', ...common, options }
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

/** Where the grades the student expects lead. The app never fills in the blank ones. */
export type Outlook =
  | { kind: 'nothing' }
  /** a grade expected in every course, so this is where they'd end up */
  | { kind: 'all'; cgpa: Tally; reached: boolean }
  /** one course still blank, and the lowest grade in it that gets there. Null if even an A doesn't. */
  | { kind: 'one'; course: Course; grade: Letter | null; cgpa: Tally }
  /** several still blank, and the average they'd need */
  | { kind: 'some'; blank: Course[]; needed: number; best: Tally }

export function outlook({ courses, sem, target }: PlanInput): Outlook {
  const open = courses.filter((c) => c.sem === sem && isOpen(c))
  if (!open.length) return { kind: 'nothing' }
  // Reached means the number on the ERP says so, so both sides are rounded the same way.
  const reached = (t: Tally) => Number(show(t)) + EPS >= target
  const blank = open.filter((c) => !c.expected)
  // Other semesters' expected grades aren't part of this one's plan.
  const rest = courses.filter((c) => c.sem === sem || c.grade !== null)
  const at = (more: Record<string, Letter> = {}) => cgpa(withExpected(rest.map((c) => (more[c.id] ? { ...c, expected: more[c.id] } : c))))
  if (!blank.length) return { kind: 'all', cgpa: at(), reached: reached(at()) }
  if (blank.length === 1) {
    const course = blank[0]!
    const grade = [...LETTERS].reverse().find((g) => reached(at({ [course.id]: g }))) ?? null
    return { kind: 'one', course, grade, cgpa: at({ [course.id]: grade ?? 'A' }) }
  }
  const p = plan({ courses, sem, target, pinned: Object.fromEntries(open.filter((c) => c.expected).map((c) => [c.id, c.expected!])) })
  if (p.kind === 'nothing') return p
  return { kind: 'some', blank, needed: p.needed, best: p.best }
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
  const loads = regular.map((s) => courses.filter((c) => c.sem === s).reduce((n, c) => n + c.units, 0)).filter((n) => n > 0)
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

const sum = (cs: Course[], g: Record<string, Letter>) => cs.reduce((n, c) => n + c.units * POINTS[g[c.id]!], 0)

function pick(open: Course[], pinned: Record<string, Letter>) {
  return Object.fromEntries(open.filter((c) => pinned[c.id]).map((c) => [c.id, pinned[c.id]!]))
}

/** Lowers each course in turn as far as the target allows, but never below `floor`. */
function lower(order: Course[], from: Letter, floor: Letter, need: number) {
  const grades = Object.fromEntries(order.map((c) => [c.id, from]))
  let spare = sum(order, grades) - need
  for (const c of order) {
    for (const g of LETTERS.slice(LETTERS.indexOf(from), LETTERS.indexOf(floor) + 1).reverse()) {
      const cost = c.units * (POINTS[from] - POINTS[g])
      if (cost > spare + EPS) continue
      grades[c.id] = g
      spare -= cost
      break
    }
  }
  return grades
}

/** Everything within one grade of everything else. */
function steady(order: Course[], need: number) {
  const units = order.reduce((n, c) => n + c.units, 0)
  const from = [...LETTERS].reverse().find((g) => units * POINTS[g] + EPS >= need)!
  return lower(order, from, LETTERS[Math.min(LETTERS.indexOf(from) + 1, LETTERS.length - 1)]!, need)
}

/** As for most courses, so the first ones in `order` can slip as far as a C. */
const easeOff = (order: Course[], need: number) => lower(order, 'A', 'C', need)
