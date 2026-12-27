import type { Marks } from './marks'
import type { Picks } from './timetable'

export type Letter = 'A' | 'A-' | 'B' | 'B-' | 'C' | 'C-' | 'D' | 'E'
export type NonLetter = 'NC' | 'W' | 'RC' | 'I' | 'GA' | 'GD' | 'PR' | 'CLR'
export type Grade = Letter | NonLetter

/** What a course counts towards in the degree. 'none' is someone saying it counts for nothing. */
export type Counts = 'core' | 'del' | 'hel' | 'open' | 'none'

export interface Course {
  id: string
  code: string
  title: string
  units: number
  sem: string
  /** null = no grade yet */
  grade: Grade | null
  /** what you think you'll get. Kept after the real grade arrives, to compare. Never leaves the device, like grade and marks. */
  expected?: Letter
  /** The app filled this course in, with an expected A to start from. Gone once the real grade is in. Never leaves the device either. */
  guess?: true
  /** position within its semester */
  order: number
  /** lecture, tutorial and practical section, for the timetable */
  picks?: Picks
  /** What it counts as in the degree, from the ERP sheet or set by hand. */
  counts?: Counts
  /** marks in each eval, and the total aimed for */
  marks?: Marks
}
