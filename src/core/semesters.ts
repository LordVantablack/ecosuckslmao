/** Oldest first. S1 is the summer after first year, and so on. */
export const SEMESTERS = [
  '1-1', '1-2', 'S1', '2-1', '2-2', 'S2', '3-1', '3-2', 'S3', '4-1', '4-2', 'S4', '5-1', '5-2',
] as const

const rank = new Map<string, number>(SEMESTERS.map((s, i) => [s, i]))
export const semRank = (s: string) => rank.get(s) ?? -1
export const isSemester = (s: unknown): s is string => typeof s === 'string' && rank.has(s)
/** The latest semester with courses in it, apart from this one, or null. */
export const lastWith = (courses: { sem: string }[], not: string): string | null => SEMESTERS.findLast((s) => s !== not && courses.some((c) => c.sem === s)) ?? null
export const semName = (s: string) => (s[0] === 'S' ? `Summer ${s[1]}` : s)
