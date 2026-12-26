import { codeKey } from './cgpa'
import type { Eval } from './evals'
import { branchOf } from './roles'
import { isShared } from './shared'

export interface Seating { id: string; name: string; type: string; by: string; at: number; mine: boolean; /** what's wrong with it, only sent to people who can remove it */ reports?: string[] }
/** One that's been reported, for whoever can remove it. */
export interface ReportedSeating extends Seating { eval: string; course: string }

export const MAX_PLAN = 5 * 1024 * 1024
/** How many one exam can have, and how many one person can have up at once. */
export const PLANS_PER_EVAL = 15
export const PLANS_PER_PERSON = 20

/** What a plan is filed under, or null for an eval only you can see. */
export const seatingKey = (e: Eval): string | null => e.exam ?? (isShared(e) ? e.id : null)
/** The course and date in a timetable exam's key. */
export function examOf(key: string): { course: string; date: string } | null {
  const [, course, date] = /^([A-Z\d-]+):(?:Midsem|Compre):(20\d\d-\d\d-\d\d)$/.exec(key) ?? []
  return course && branchOf(course) && codeKey(course) === course && !isNaN(Date.parse(date!)) ? { course, date: date! } : null
}
