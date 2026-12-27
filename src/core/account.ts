import { cleanDays, type Days, type Ignored, type OwnBreak } from './breaks'
import { codeKey } from './cgpa'
import { ALERTS, cleanEval, type Eval } from './evals'
import { cleanMove, moveId, type Move, type OwnMove } from './moves'
import { isSemester } from './semesters'
import type { Picks } from './timetable'
import type { Course } from './types'

/**
 * What a signed-in student's account keeps, so any device can load it.
 *
 * Grades, marks, expected grades and CGPA are never part of it. The app builds each
 * item from the fields listed here, and the server refuses an item with any other
 * field, so something new can't leak by accident.
 */
export interface CourseBody { code: string; title: string; units: number; sem: string; order: number; picks?: Picks }
export interface Profile {
  /** their name, if Google has it wrong. '' to use Google's */
  name: string
  /** what to call them, if not their Google name */
  nick: string
  /** degree codes from the BITS ID, such as 'A7' and 'B4', or '' */
  be: string
  msc: string
  bitsId: string
  /** the year they joined, or 0 */
  joined: number
  /** finished setting up, so other devices skip it */
  done: boolean
  /** default reminders, in minutes before */
  alerts: number[]
}
export type Item = { kind: 'course'; id: string; body: CourseBody } | { kind: 'eval'; id: string; body: Omit<Eval, 'id'> } | { kind: 'me'; id: 'me'; body: Profile }
  /** your own days with no classes */
  | { kind: 'break'; id: string; body: Days }
  /** "show my classes anyway", by the id of the days it's about */
  | { kind: 'ignore'; id: string; body: {} }
  /** a class you moved */
  | { kind: 'move'; id: string; body: Move }
export type Gone = { kind: Item['kind']; id: string; body: null }
export type Kind = Item['kind']

export const NEW_PROFILE: Profile = { name: '', nick: '', be: '', msc: '', bitsId: '', joined: 0, done: false, alerts: [1440, 60] }
export const units = (u: unknown): u is number => typeof u === 'number' && Number.isInteger(u * 2) && u >= 0 && u <= 40
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max

function course(x: any): CourseBody | null {
  if (!text(x?.code, 40) || !text(x.title, 200) || !units(x.units) || !isSemester(x.sem) || !Number.isFinite(x.order)) return null
  const picks = Object.fromEntries(['L', 'T', 'P'].filter((k) => Number.isInteger(x.picks?.[k]) && x.picks[k] > 0).map((k) => [k, x.picks[k]]))
  return { code: x.code, title: x.title, units: x.units, sem: x.sem, order: x.order, ...(Object.keys(picks).length ? { picks } : {}) }
}
function profile(x: any): Profile | null {
  if (!text(x?.name ?? '', 80) || !text(x?.nick, 40) || !text(x.be, 4) || !text(x.msc, 4) || !text(x.bitsId, 20) || typeof x.done !== 'boolean' || !Array.isArray(x.alerts)) return null
  if (x.joined !== 0 && !(Number.isInteger(x.joined) && x.joined >= 2000 && x.joined < 2100)) return null
  return { name: x.name ?? '', nick: x.nick, be: x.be, msc: x.msc, bitsId: x.bitsId, joined: x.joined, done: x.done, alerts: ALERTS.map((a) => a[0]).filter((a) => x.alerts.includes(a)) }
}
function evalBody(x: any, id: string): Omit<Eval, 'id'> | null {
  const e = cleanEval({ ...x, id })
  if (!e) return null
  const { id: _, ...rest } = e
  return rest
}

/** Its id says which class it's about, so two devices that move the same one agree. */
function moveBody(x: any, id: string): Move | null { const m = cleanMove(x); return m && moveId(m) === id ? m : null }

/** The parts of something on this device that may be sent. Null if it isn't fit to save. */
export function toItem(kind: Kind, id: string, x: Course | Eval | Profile | OwnBreak | Ignored | OwnMove): Item | null {
  const body = kind === 'course' ? course(x) : kind === 'eval' ? evalBody(x, id) : kind === 'break' ? cleanDays(x) : kind === 'ignore' ? {} : kind === 'move' ? moveBody(x, id) : profile(x)
  return body && ({ kind, id, body } as Item)
}
/** For the server. Null if anything is wrong, or if there's any field that isn't on the list. */
export function cleanItem(x: any): Item | Gone | null {
  if (!['course', 'eval', 'me', 'break', 'ignore', 'move'].includes(x?.kind) || !text(x.id, 80) || !x.id || (x.kind === 'me' && x.id !== 'me')) return null
  if (x.body === null) return { kind: x.kind, id: x.id, body: null }
  if (typeof x.body !== 'object') return null
  const item = toItem(x.kind, x.id, x.body)
  return item && Object.keys(x.body).every((k) => k in item.body) && Object.keys(x.body.picks ?? {}).every((k) => 'LTP'.includes(k)) ? item : null
}

/** The same course, eval or days off, added separately on two devices. */
export const sameCourse = (a: CourseBody, b: CourseBody) => !!codeKey(a.code) && codeKey(a.code) === codeKey(b.code) && a.sem === b.sem
export const sameEval = (a: Omit<Eval, 'id'>, b: Omit<Eval, 'id'>) =>
  a.exam || b.exam ? a.exam === b.exam : a.kind === b.kind && a.date === b.date && a.start === b.start && a.title === b.title && codeKey(a.code) === codeKey(b.code)
export const sameDays = (a: Days, b: Days) => a.name === b.name && a.first === b.first && a.last === b.last
