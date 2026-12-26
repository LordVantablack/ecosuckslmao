import { codeKey } from './cgpa'
import { branchOf } from './shared'

/** What someone says about a course. There is no name, grade or date in it, on purpose. */
export interface ReviewBody {
  course: string
  stars: number
  /** Would they take it again? */
  again: boolean
  prof: string
  /** When they took it, like '2026-1', or '' if they'd rather not say. */
  term: string
  text: string
}
export interface Review extends ReviewBody { id: string; version: number }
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
  return { course, stars: x.stars, again: x.again, prof, term, text: words }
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
  return { count: l.length, stars: (l.reduce((n, r) => n + r.stars, 0) / l.length).toFixed(1), again: Math.round((100 * l.filter((r) => r.again).length) / l.length) }
}
