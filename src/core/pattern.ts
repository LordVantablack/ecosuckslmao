import { codeKey } from './cgpa'
import type { Course } from './types'
/** Which of the 8 patterns a course has, in the order its semester's courses were added. 0 if they don't take it. */
export function patternOf(code: string, courses: Pick<Course, 'code' | 'sem'>[]): number {
  const key = codeKey(code)
  const own = courses.findLast((c) => c.code && codeKey(c.code) === key)
  if (!own) return 0
  const term = [...new Set(courses.filter((c) => c.sem === own.sem && c.code).map((c) => codeKey(c.code)))]
  return (term.indexOf(key) % 8) + 1
}
