import { codeKey } from './cgpa'
import { cleanMarks, isComplete, type Item, type Marks, type Part } from './marks'
import type { Course } from './types'

/** How a course is marked, and its class averages, without anyone's scores. */
export interface Scheme { parts: Part[]; total?: number }
export interface SharedScheme extends Scheme { course: string; term: string; version: number; by: string; at: number }

/**
 * The semester a day belongs to, as '2026-2'. From 20 December it's the second
 * semester and from 20 July the first, so handouts can go up before classes start.
 */
export function termOf(date: string): string {
  const y = +date.slice(0, 4)
  const day = date.slice(5)
  return day >= '12-20' ? `${y}-2` : day >= '07-20' ? `${y}-1` : day >= '05-20' ? `${y - 1}-S` : `${y - 1}-2`
}

/** Someone's own tracker as a scheme to share. Their scores, guesses, rechecks and goal are left out. */
export function toScheme(m: Marks): Scheme {
  const parts = m.parts.map((p) => ({ ...p, items: p.items.map((i): Item => ({ id: i.id, name: i.name, out: i.out, got: null, guess: false, average: i.average })) }))
  return { parts, ...(m.total !== undefined && { total: m.total }) }
}
/** Null unless it's a sound scheme that adds up to 100%. */
export function cleanScheme(x: any): Scheme | null {
  const m = cleanMarks({ parts: x?.parts, total: x?.total, goal: null })
  return m && m.parts.length && isComplete(m) ? toScheme(m) : null
}

/** Changes when parts, weights or papers do, but not with scores or averages. */
export function shapeOf(m: Pick<Marks, 'parts' | 'total'>): string {
  const s = JSON.stringify([m.total ?? 0, m.parts.map((p) => [p.id, p.kind, p.name, p.weight, p.best, p.items.map((i) => [i.id, i.name, i.out])])])
  let h = 5381
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0
  return h.toString(36)
}

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const scored = (i: Item) => i.got !== null
/**
 * The shared scheme with your own scores put in their places. `lost` lists your
 * scores that have no place in it: if there are any, ask before using the result.
 */
export function applyScheme(mine: Marks | undefined, s: Scheme): { marks: Marks; lost: Item[] } {
  const left = new Map((mine?.parts ?? []).map((p) => [p, [...p.items]]))
  const take = (part: Part | undefined, test: (i: Item) => boolean) => {
    for (const [p, items] of left) {
      const n = part && p !== part ? -1 : items.findIndex(test)
      if (n >= 0) return items.splice(n, 1)[0]
    }
  }
  // Same ids first, everywhere, so a guess by name can't take a paper that has an exact match.
  const own = new Map<string, Item | undefined>()
  for (const p of s.parts) for (const i of p.items) own.set(i.id, take(undefined, (x) => x.id === i.id))
  const parts = s.parts.map((p) => {
    const same = mine?.parts.filter((x) => x.kind === p.kind) ?? []
    const part = mine?.parts.find((x) => x.id === p.id) ?? same.find((x) => plain(x.name) === plain(p.name)) ?? (same.length === 1 && s.parts.filter((x) => x.kind === p.kind).length === 1 ? same[0] : undefined)
    return { ...p, items: p.items.map((i): Item => {
      const was = own.get(i.id) ?? (part && (take(part, (x) => plain(x.name) === plain(i.name)) ?? (p.items.length === 1 && part.items.length === 1 ? take(part, () => true) : undefined)))
      if (!was) return i
      const average = i.average ?? was.average
      // A score that no longer fits the paper's total can't be carried over.
      if (was.out !== i.out && scored(was)) { left.get(mine!.parts.find((x) => x.items.includes(was))!)!.push(was); return i }
      return { ...was, id: i.id, name: i.name, out: i.out, average: average !== null && Math.abs(average) <= i.out ? average : null }
    }) }
  })
  const total = s.total ?? mine?.total
  const marks: Marks = { parts, goal: mine?.goal ?? null, ...(total !== undefined && { total }) }
  return { marks: { ...marks, shape: shapeOf(marks) }, lost: [...left.values()].flat().filter(scored) }
}

/** What using the shared scheme would do, or null if your tracker is already set up that way. */
export function offer(mine: Marks | undefined, s: Scheme): { marks: Marks; lost: Item[] } | null {
  const o = applyScheme(mine, s)
  return mine && o.marks.shape === shapeOf(mine) ? null : o
}
/** True when sharing this tracker would change nothing. */
export const sameScheme = (m: Marks, s: Scheme) => JSON.stringify(toScheme(m)) === JSON.stringify(cleanScheme(s))

/**
 * What a newly shared scheme does to your tracker without asking. An empty tracker,
 * or one that came from sharing and wasn't changed since, follows it. One you set up
 * or changed yourself keeps its parts, and only gets averages for papers it shares.
 */
export function follow(mine: Marks | undefined, s: Scheme): Marks | undefined {
  if (!mine?.parts.length || (mine.shape && mine.shape === shapeOf(mine))) {
    const { marks, lost } = applyScheme(mine, s)
    if (!lost.length) return marks
  }
  const averages = new Map(s.parts.flatMap((p) => p.items.map((i) => [i.id, i])))
  return mine && { ...mine, parts: mine.parts.map((p) => ({ ...p, items: p.items.map((i) => {
    const x = averages.get(i.id)
    return x && x.average !== null && x.out === i.out ? { ...i, average: x.average } : i
  }) })) }
}

/** The courses in `sem` whose trackers a set of shared schemes changes. */
export function fillMarks(courses: Course[], sem: string, schemes: SharedScheme[]): Course[] {
  const by = new Map(schemes.map((s) => [s.course, s]))
  return courses.flatMap((c) => {
    const s = c.sem === sem && by.get(codeKey(c.code))
    const marks = s && follow(c.marks, s)
    return marks && JSON.stringify(marks) !== JSON.stringify(c.marks) ? [{ ...c, marks }] : []
  })
}
