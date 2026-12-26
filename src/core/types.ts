import type { Marks } from './marks'
import type { Picks } from './timetable'

export type Letter = 'A' | 'A-' | 'B' | 'B-' | 'C' | 'C-' | 'D' | 'E'
export type NonLetter = 'NC' | 'W' | 'RC' | 'I' | 'GA' | 'GD' | 'PR' | 'CLR'
export type Grade = Letter | NonLetter

export interface Course {
  id: string
  code: string
  title: string
  units: number
  sem: string
  /** null = no grade yet */
  grade: Grade | null
  /** position within its semester */
  order: number
  /** lecture, tutorial and practical section, for the timetable */
  picks?: Picks
  /** marks in each eval, and the total aimed for */
  marks?: Marks
}
