import type { Eval } from './evals'
import { LETTERS } from './grades'
import type { Letter } from './types'

export const PART_KINDS = ['Quiz', 'Midsem', 'Compre', 'Lab', 'Assignment', 'Project', 'Other'] as const
export type PartKind = (typeof PART_KINDS)[number]

export interface Item {
  id: string
  name: string
  /** what it's marked out of */
  out: number
  /** null = no marks yet. Can be below zero, because of negative marking. */
  got: number | null
  /** true when `got` is only what the student expects */
  guess: boolean
  /** class average, in marks */
  average: number | null
  /** set while a recheck is pending. `hope` is the marks expected after it, if any. `got` stays the official score. */
  recheck?: { hope: number | null }
  /** the score before a recheck changed it */
  before?: number
}
/** One line of the handout, such as "Quizzes, 20%, best 3 of 4". Every item that counts is worth the same. */
export interface Part {
  id: string
  kind: PartKind
  name: string
  /** percent of the course */
  weight: number
  /** how many of the best items count */
  best: number
  items: Item[]
}
/** The percent of the course the student is aiming for. Cutoffs aren't known in advance, so it is always their own number. */
export interface Goal { total: number; grade: Letter | null }
export interface Marks {
  parts: Part[]
  goal: Goal | null
  /** what the course is marked out of, if the student set it. Use `courseTotal`. */
  total?: number
  /** set when the parts came from a shared scheme: see scheme.ts */
  shape?: string
}

export const noMarks = (): Marks => ({ parts: [], goal: null })

const EPS = 1e-9
const sum = (l: number[]) => l.reduce((a, b) => a + b, 0)
const top = (l: number[], n: number) => [...l].sort((a, b) => b - a).slice(0, n)
const marked = (i: Item) => i.got !== null && !i.guess

export const weightOf = (m: Marks) => sum(m.parts.map((p) => p.weight))
/** Handouts with three equal parts say 33.3%, so 99.9 is allowed. */
export const isComplete = (m: Marks) => Math.abs(weightOf(m) - 100) < 0.11

/** Total out of 100 if every blank item gets the fraction `x`. */
function totalAt(m: Marks, x: number, guesses: boolean): number {
  const known = (i: Item) => i.got !== null && (guesses || !i.guess)
  const points = sum(m.parts.map((p) => (p.weight * sum(top(p.items.map((i) => (known(i) ? i.got! / i.out : x)), p.best))) / p.best))
  return isComplete(m) ? (points * 100) / weightOf(m) : points
}

/** The final total with zero, and with full marks, in everything not marked yet. Guesses aren't used. */
export const range = (m: Marks) => ({ low: totalAt(m, 0, false), high: totalAt(m, 1, false) })

/** Percent scored so far, and how much of the course that covers. Null before the first marks. */
export function soFar(m: Marks): { percent: number; weight: number } | null {
  let points = 0
  let weight = 0
  for (const p of m.parts) {
    const got = top(p.items.filter(marked).map((i) => i.got! / i.out), p.best)
    points += (p.weight * sum(got)) / p.best
    weight += (p.weight * got.length) / p.best
  }
  return weight ? { percent: (points / weight) * 100, weight } : null
}

/**
 * What the course is marked out of. Unless the student has set it, it comes from
 * the papers when they agree (60 marks for 30% means 200). Otherwise 100.
 */
export function courseTotal(m: Marks): number {
  if (m.total) return m.total
  const parts = m.parts.map((p) => ({ weight: p.weight, marks: p.items.every((i) => i.out === p.items[0]!.out) ? p.items[0]!.out * p.best : NaN }))
  const ratio = sum(parts.map((p) => p.marks)) / weightOf(m)
  if (!parts.every((p) => Math.abs(p.marks / p.weight / ratio - 1) < 0.01)) return 100
  const total = isComplete(m) ? sum(parts.map((p) => p.marks)) : Math.round(ratio * 200) / 2
  return total > 0 && total <= LIMITS.total ? total : 100
}

/**
 * Marks above (or below) the class average, on the scale of the course total, over
 * the items that have both. In a best-of-n with more than n of those, their typical
 * gap is used n times, because the class's own best-of-n average isn't known.
 */
export function versusClass(m: Marks): { by: number; items: Item[] } | null {
  let by = 0
  const items: Item[] = []
  for (const p of m.parts) {
    const both = p.items.filter((i) => marked(i) && i.average !== null)
    if (!both.length) continue
    const gaps = both.map((i) => (i.got! - i.average!) / i.out)
    by += (p.weight * sum(gaps) * Math.min(1, p.best / gaps.length)) / p.best
    items.push(...both)
  }
  return items.length ? { by: (by / 100) * courseTotal(m), items } : null
}

/** Changes a score. If a recheck was pending, this is its result, so the old score is kept beside it. */
export function rescore(i: Item, got: number | null): Item {
  const { recheck, before, ...rest } = i
  if (got === i.got) return i
  const old = recheck && i.got !== null ? i.got : before
  return { ...rest, got, guess: false, ...(old !== undefined && got !== null && old !== got && { before: old }) }
}

/** The same marks if every recheck ends the way the student hopes. Null if there's nothing to hope for. */
export function afterRechecks(m: Marks): Marks | null {
  const hoping = (i: Item) => i.recheck && i.recheck.hope !== null
  if (!m.parts.some((p) => p.items.some(hoping))) return null
  return { ...m, parts: m.parts.map((p) => ({ ...p, items: p.items.map((i) => (hoping(i) ? { ...i, got: i.recheck!.hope } : i)) })) }
}

export type Need =
  /** no goal, no parts, or the weights don't add up to 100 yet */
  | { kind: 'unknown' }
  /** nothing left to score */
  | { kind: 'done'; total: number; reached: boolean }
  /** zero in everything left is enough */
  | { kind: 'safe'; total: number }
  /** full marks in everything left isn't */
  | { kind: 'impossible'; best: number }
  /** `percent` in everything left. `items` holds the marks that is for each blank item, or null if it wouldn't count. */
  | { kind: 'need'; percent: number; items: Record<string, number | null> }

/** What it takes to reach the goal, scoring equally well in everything left. Guesses count as real marks here. */
export function need(m: Marks): Need {
  if (!m.goal || !m.parts.length || !isComplete(m)) return { kind: 'unknown' }
  const goal = m.goal.total
  const f = (x: number) => totalAt(m, x, true)
  const blank = m.parts.some((p) => p.items.some((i) => i.got === null))
  if (!blank) return { kind: 'done', total: f(0), reached: f(0) + EPS >= goal }
  if (f(0) + EPS >= goal) return { kind: 'safe', total: f(0) }
  if (f(1) + EPS < goal) return { kind: 'impossible', best: f(1) }

  // f only bends where a blank overtakes a known mark, so it is a straight line between these.
  const bends = m.parts.flatMap((p) => p.items.flatMap((i) => (i.got !== null && i.got > 0 ? [i.got / i.out] : [])))
  let a = 0
  let x = 1
  for (const b of [...bends, 1].sort((p, q) => p - q)) {
    if (f(b) + EPS >= goal) {
      x = f(b) - f(a) > EPS ? Math.min(b, a + ((goal - f(a)) * (b - a)) / (f(b) - f(a))) : b
      break
    }
    a = b
  }

  const items: Record<string, number | null> = {}
  for (const p of m.parts) {
    const beaten = p.items.filter((i) => i.got !== null && i.got / i.out + EPS >= x).length
    for (const i of p.items) if (i.got === null) items[i.id] = beaten >= p.best ? null : Math.min(i.out, Math.ceil(x * i.out * 2 - 1e-6) / 2)
  }
  return { kind: 'need', percent: x * 100, items }
}

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
/**
 * The blank item a calendar eval is about, and the marks needed in it. Matches by
 * name, then by type. Null when that could mean two items with different answers.
 */
export function needFor(m: Marks | undefined, e: Pick<Eval, 'kind' | 'title'>): { item: Item; marks: number } | null {
  if (!m) return null
  const n = need(m)
  if (n.kind !== 'need') return null
  const all = m.parts.flatMap((p) => p.items.map((item) => ({ item, kind: p.kind as string })))
  const named = plain(e.title) ? all.filter((x) => plain(x.item.name) === plain(e.title)) : []
  const found = (named.length ? named : all.filter((x) => x.kind === e.kind)).filter((x) => x.item.got === null)
  const first = found[0]?.item
  const marks = first && n.items[first.id]
  if (!first || marks == null || found.some((x) => x.item.out !== first.out || n.items[x.item.id] !== marks)) return null
  // A title that names something else ("Quiz 5") shouldn't borrow another quiz's answer.
  if (!named.length && /\d/.test(e.title)) return null
  return { item: first, marks }
}

export const LIMITS = { parts: 20, items: 30, out: 1000, total: 2000, name: 60 }

/** Everything saved or restored marks must satisfy. Null if they don't. */
export function cleanMarks(x: any): Marks | null {
  const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && v >= lo && v <= hi
  const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max
  const ids = new Set<string>()
  const fresh = (id: unknown) => text(id, 80) && !!id && !ids.has(id) && !!ids.add(id)
  if (!Array.isArray(x?.parts) || x.parts.length > LIMITS.parts) return null
  const parts: Part[] = []
  for (const p of x.parts) {
    if (!fresh(p?.id) || !PART_KINDS.includes(p.kind) || !text(p.name, LIMITS.name) || !num(p.weight, 0.01, 100)) return null
    if (!Array.isArray(p.items) || !p.items.length || p.items.length > LIMITS.items) return null
    if (!Number.isInteger(p.best) || !num(p.best, 1, p.items.length)) return null
    const items: Item[] = []
    for (const i of p.items) {
      if (!fresh(i?.id) || !text(i.name, LIMITS.name) || !num(i.out, 0.5, LIMITS.out)) return null
      if (i.got !== null && !num(i.got, -i.out, i.out)) return null
      if (i.average !== null && !num(i.average, -i.out, i.out)) return null
      const guess = i.guess === true && i.got !== null
      const hope = i.recheck?.hope ?? null
      if (hope !== null && !num(hope, -i.out, i.out)) return null
      // Only a real score can be rechecked.
      const recheck = i.recheck && i.got !== null && !guess ? { recheck: { hope } } : {}
      if (i.before !== undefined && !num(i.before, -i.out, i.out)) return null
      const before = i.before !== undefined && i.got !== null && !guess ? { before: i.before } : {}
      items.push({ id: i.id, name: i.name, out: i.out, got: i.got, guess, average: i.average, ...recheck, ...before })
    }
    parts.push({ id: p.id, kind: p.kind, name: p.name, weight: p.weight, best: p.best, items })
  }
  if (x.goal !== null && (!num(x.goal?.total, 0, 100) || (x.goal.grade !== null && !LETTERS.includes(x.goal.grade)))) return null
  if (x.total !== undefined && !num(x.total, 1, LIMITS.total)) return null
  if (x.shape !== undefined && !text(x.shape, 20)) return null
  return { parts, ...(x.total !== undefined && { total: x.total }), ...(x.shape !== undefined && { shape: x.shape }), goal: x.goal && { total: x.goal.total, grade: x.goal.grade } }
}

/** "Quiz 1", "Quiz 2"... or just "Midsem" when there's one. Keeps marks already entered; null if that would drop some. */
export function resize(items: Item[], count: number, name: string, out: number, id: () => string): Item[] | null {
  if (items.slice(count).some((i) => i.got !== null || i.average !== null)) return null
  const kept = items.slice(0, count)
  // A lone "Quiz" becomes "Quiz 1" once there are more of them.
  if (kept.length === 1 && count > 1 && kept[0]!.name === name) kept[0] = { ...kept[0]!, name: `${name} 1` }
  return Array.from({ length: count }, (_, n) => kept[n] ?? { id: id(), name: count === 1 ? name : `${name} ${n + 1}`, out, got: null, guess: false, average: null })
}
