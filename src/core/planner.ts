import { codeKey, countedAttempts, tally, type Tally } from './cgpa'
import { LETTERS, POINTS } from './grades'
import type { Course, Letter } from './types'

export interface PlanInput {
  courses: Course[]
  /** The semester being planned. Its ungraded courses are what we solve for. */
  sem: string
  /** e.g. 8.5 */
  target: number
  /** Guesses the student has pinned, by course id. */
  pinned?: Record<string, Letter>
}
/** steady: similar grades. small/big: high grades elsewhere so the small/big courses can slip. */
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
  const open = courses.filter((c) => c.sem === sem && c.grade === null && c.units > 0)
  if (open.length === 0) return { kind: 'nothing' }

  // A repeat replaces its old grade, so the old one can't count in the base.
  const replaced = new Set(open.map((c) => codeKey(c.code)).filter(Boolean))
  const base = tally(countedAttempts(courses).filter((c) => !replaced.has(codeKey(c.code))))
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
