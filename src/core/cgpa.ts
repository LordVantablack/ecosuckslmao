import { POINTS, isLetter } from './grades'
import { SEMESTERS, semRank } from './semesters'
import { taking } from './taking'
import type { Course } from './types'

/** Grade points earned (units x points) and the units they were earned over. */
export interface Tally {
  points: number
  units: number
}

/** "CS F111", "csf111" and "CS  F111" are the same course. */
export const codeKey = (code: string) => code.replace(/\s+/g, '').toUpperCase()

/** Adds up the letter grades. Anything without a letter grade is skipped. */
export function tally(courses: Iterable<Course>): Tally {
  let points = 0
  let units = 0
  for (const c of courses) {
    if (!isLetter(c.grade)) continue
    points += c.units * POINTS[c.grade]
    units += c.units
  }
  return { points, units }
}

/**
 * One attempt per course: the latest one with a letter grade. A repeat's new
 * grade replaces the old, even if it is worse. A later NC, W or ungraded
 * attempt leaves the old grade standing.
 */
export function countedAttempts(courses: Iterable<Course>): Course[] {
  const latest = new Map<string, Course>()
  for (const c of courses) {
    if (!isLetter(c.grade)) continue
    const key = codeKey(c.code) || c.id // unnamed courses are never merged
    const old = latest.get(key)
    if (!old || semRank(c.sem) >= semRank(old.sem)) latest.set(key, c)
  }
  return [...latest.values()]
}

export const sgpa = (courses: Course[], sem: string) => tally(courses.filter((c) => c.sem === sem))
/** The SGPA your expected grades would give, over the courses that have one. */
export const expectedSgpa = (courses: Course[], sem: string) => tally(courses.filter((c) => c.sem === sem && c.expected && taking(c)).map((c) => ({ ...c, grade: c.expected! })))
export const cgpa = (courses: Course[]) => tally(countedAttempts(courses))
/** Real grades where they're in, and the student's own expected grades where they aren't. */
export const withExpected = (courses: Course[]): Course[] => courses.map((c) => (c.grade === null && c.expected ? { ...c, grade: c.expected } : c))
/** Environmental Studies and Physical Well-being get Good or Poor, not a letter, so they never start with an expected one. */
export const unlettered = (code: string) => /^BITS(F225|K101(-2)?)$/.test(codeKey(code))
/** Whether this grade is still the one the app started them off with. */
export const isGuess = (c: Course) => !!c.guess && c.grade === null && !!c.expected
/** Past courses the app filled in count with their starting grade, until the real one is in. */
export const withGuesses = (courses: Course[]): Course[] => courses.map((c) => (isGuess(c) ? { ...c, grade: c.expected! } : c))
export const expectedCgpa = (courses: Course[]) => cgpa(withExpected(courses))

export interface HistoryPoint {
  sem: string
  sgpa: Tally
  /** CGPA as it stood at the end of that semester. */
  cgpa: Tally
}

export function history(courses: Course[]): HistoryPoint[] {
  const out: HistoryPoint[] = []
  for (const sem of SEMESTERS) {
    const s = sgpa(courses, sem)
    if (s.units === 0) continue
    out.push({ sem, sgpa: s, cgpa: cgpa(courses.filter((c) => semRank(c.sem) <= semRank(sem))) })
  }
  return out
}

/** Two decimals, halves up, worked out without a rounding error. "–" if nothing is graded. */
export function show({ points, units }: Tally): string {
  if (units === 0) return '–'
  return (Math.floor((200 * points + units) / (2 * units)) / 100).toFixed(2)
}

/** The 2026 curriculum (codes like "CS U101") counts credit hours; older ones count units. */
export const inHours = (code: string) => /^[A-Z]+U\d/.test(codeKey(code))
export function mixesUnitsAndHours(courses: Course[]): boolean {
  const revised = courses.filter((c) => inHours(c.code)).length
  return revised > 0 && revised < courses.length
}
