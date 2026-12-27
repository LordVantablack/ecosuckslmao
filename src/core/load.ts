import { inHours } from './cgpa'
import { semRank } from './semesters'
import { taking } from './taking'
import type { Course } from './types'

/** What BITS lets a first degree student register for in a semester (Academic Regulations 1.01). ERP refuses anything past it. */
export const MOST_UNITS = 25
type Counted = Pick<Course, 'code'> & { units: number | null }

/** Units towards the limit. Courses of the 2026 curriculum count credit hours, which are bigger numbers with no published limit, so they're left out. */
export const loadOf = (list: Counted[]) => list.reduce((n, c) => n + (inHours(c.code) ? 0 : c.units ?? 0), 0)
/** What someone is taking in a semester. A dropped course takes up no room. */
export const takenIn = (courses: Course[], sem: string) => courses.filter((c) => c.sem === sem && taking(c))
/** Only this semester and later ones have a limit. What someone really took in a past one is never turned away. */
export const hasLimit = (sem: string, now: string) => semRank(sem) >= semRank(now)

/** Why a change can't be made, or '' if it can. Making a list that's already too long shorter is always fine. */
export function tooMany(before: Counted[], after: Counted[], title: string): string {
  const n = loadOf(after)
  return n > MOST_UNITS && n > loadOf(before) ? `${title} would make it ${n} units. BITS allows ${MOST_UNITS} a semester, so remove something first.` : ''
}
/** "18 of 25 units", or '' when nothing here counts in units. */
export const loadText = (list: Counted[]) => (list.length && list.every((c) => inHours(c.code)) ? '' : `${loadOf(list)} of ${MOST_UNITS} units`)
