import { codeKey } from './cgpa'
import { branchOf } from './roles'

/** Optional ratings from 1 to 5, where 5 is always the good end. 0 means they skipped it. */
export const RATES = [['grading', 'Grading', 'harsh', 'fair'], ['workload', 'Workload', 'heavy', 'light'], ['teaching', 'Teaching', 'poor', 'great']] as const
export type Rates = Record<(typeof RATES)[number][0], number>
/** What someone says about a course. There is no name, grade or date in it, on purpose. */
export interface ReviewBody extends Rates {
  course: string
  stars: number
  /** Would they take it again? */
  again: boolean
  prof: string
  /** When they took it, like '2026-1', or '' if they'd rather not say. */
  term: string
  text: string
}
/** Who wrote it, if they chose to say. Always from their BITS account, never typed. */
export interface Writer { name: string; id: string }
export interface Review extends ReviewBody { id: string; version: number; by: Writer | null }
/** 'f20230123@goa...' is 'f20230123'. Pilani has the same numbers, so theirs say so. */
export const idOf = (email: string) => email.split('@')[0]! + (/@pilani\./i.test(email) ? ' (Pilani)' : '')
export type ReviewState = 'waiting' | 'shown' | 'turned-down'
/** Your own review, with where it has got to. */
export interface MyReview extends Review { state: ReviewState; why: string }
/** What whoever approves reviews sees. */
export interface QueuedReview extends MyReview { reports: string[] }

export const TEXT_MAX = 600
export const PROF_MAX = 60
export const WHY_MAX = 200
/** With fewer people than this holding a pass for a course, a reader could guess the author. */
export const FEW = 5
/** A course's average is shown from this many reviews. Under it, one person moves it too much. */
export const ENOUGH = 5
/** How many reviews a course has, and its average once there are enough. */
export interface Rating { count: number; stars: string }

const text = (x: unknown, max: number, lines = false) => {
  const s = typeof x === 'string' ? x.replace(lines ? /[^\P{C}\n]/gu : /\p{C}/gu, '').trim() : ''
  return s.length <= max ? s : null
}

/** Checks a review, on the phone and again on the server. Null if anything is wrong. */
export function cleanReview(x: any): ReviewBody | null {
  const course = codeKey(String(x?.course ?? ''))
  const prof = text(x?.prof, PROF_MAX)
  const words = text(x?.text, TEXT_MAX, true)
  const term = x?.term ?? ''
  if (!branchOf(course) || ![1, 2, 3, 4, 5].includes(x?.stars) || typeof x.again !== 'boolean' || prof === null || words === null) return null
  if (term !== '' && !(typeof term === 'string' && /^20\d\d-[12S]$/.test(term))) return null
  const rates = Object.fromEntries(RATES.map(([k]) => [k, x[k] ?? 0])) as Rates
  if (!Object.values(rates).every((n) => [0, 1, 2, 3, 4, 5].includes(n))) return null
  return { course, stars: x.stars, again: x.again, ...rates, prof, term, text: words }
}

/** '2026-1' is the first semester of 2026-27. */
export function termName(term: string): string {
  const y = +term.slice(0, 4)
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}, ${{ 1: 'first semester', 2: 'second semester', S: 'summer term' }[term[5]!]}`
}
/** The last five years of terms, newest first. */
export function recentTerms(now: string): string[] {
  const out: string[] = []
  for (let y = +now.slice(0, 4), t = '12S'.indexOf(now[5]!); out.length < 15; t--) {
    if (t < 0) { t = 2; y-- }
    out.push(`${y}-${'12S'[t]}`)
  }
  return out
}

export function summary(l: ReviewBody[]) {
  if (!l.length) return null
  const mean = (k: 'stars' | keyof Rates) => { const n = l.map((r) => r[k]).filter(Boolean); return n.length ? (n.reduce((a, b) => a + b, 0) / n.length).toFixed(1) : '' }
  return { count: l.length, stars: mean('stars'), means: { grading: mean('grading'), workload: mean('workload'), teaching: mean('teaching') }, again: Math.round((100 * l.filter((r) => r.again).length) / l.length) }
}
