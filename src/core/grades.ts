import type { Grade, Letter } from './types'

/** Academic Regulations (April 2023) 4.11a. */
export const POINTS: Record<Letter, number> = {
  A: 10, 'A-': 9, B: 8, 'B-': 7, C: 6, 'C-': 5, D: 4, E: 2,
}
/** Best first. */
export const LETTERS = Object.keys(POINTS) as Letter[]

/** Everything else: recorded, but never part of SGPA or CGPA (4.12, 4.21). */
export const OTHER: { grade: Grade; label: string }[] = [
  { grade: 'NC', label: 'Not cleared' },
  { grade: 'W', label: 'Withdrawn' },
  { grade: 'RC', label: 'Registration cancelled' },
  { grade: 'I', label: 'Incomplete' },
  { grade: 'GA', label: 'Grade awaited' },
  { grade: 'GD', label: 'Good' },
  { grade: 'PR', label: 'Poor' },
  { grade: 'CLR', label: 'Cleared' },
]
const ALL = new Set<string>([...LETTERS, ...OTHER.map((o) => o.grade)])

export const isLetter = (g: Grade | null): g is Letter => g !== null && Object.hasOwn(POINTS, g)
/** With a proper minus sign, for showing. */
export const pretty = (g: Grade) => g.replace('-', '−')
export const isGrade = (g: unknown): g is Grade => typeof g === 'string' && ALL.has(g)
