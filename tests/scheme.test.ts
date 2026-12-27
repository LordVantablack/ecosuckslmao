import { expect, it } from 'vitest'
import { addScore, hasScores, cleanMarks, type Item, type Marks } from '../src/core/marks'
import { applyScheme, cleanScheme, fillMarks, follow, offer, sameScheme, termOf, toScheme, type Scheme } from '../src/core/scheme'
import { c } from './helpers'

const item = (id: string, name: string, out: number, x: Partial<Item> = {}): Item => ({ id, name, out, got: null, guess: false, average: null, ...x })
const shared = (avg: number | null = null): Scheme => ({ total: 200, parts: [
  { id: 'q', kind: 'Quiz', name: 'Quizzes', weight: 20, best: 2, items: [item('q1', 'Quiz 1', 20, { average: avg }), item('q2', 'Quiz 2', 20), item('q3', 'Quiz 3', 20)] },
  { id: 'm', kind: 'Midsem', name: 'Midsem', weight: 30, best: 1, items: [item('m1', 'Midsem', 60)] },
  { id: 'c', kind: 'Compre', name: 'Compre', weight: 50, best: 1, items: [item('c1', 'Compre', 100)] },
] })
const scores = (m?: Marks) => Object.fromEntries(m!.parts.flatMap((p) => p.items.filter((i) => i.got !== null).map((i) => [i.id, i.got])))
const score = (m: Marks, id: string, x: Partial<Item>): Marks => ({ ...m, parts: m.parts.map((p) => ({ ...p, items: p.items.map((i) => (i.id === id ? { ...i, ...x } : i)) })) })

it('sharing never includes anything personal', () => {
  const mine = { ...score(applyScheme(undefined, shared(11)).marks, 'q1', { got: 15, recheck: { hope: 17 }, before: 12 }), goal: { total: 80 } }
  expect(toScheme(mine)).toEqual(shared(11))
  expect(cleanScheme({ ...mine, version: 3 })).toEqual(shared(11))
})
it('only shares schemes that add up', () => {
  expect(cleanScheme({ parts: shared().parts.slice(1) })).toBeNull()
  expect(cleanScheme({ parts: [] })).toBeNull()
  expect(cleanScheme(null)).toBeNull()
})
it('fills an empty tracker, and keeps your scores, goal and recheck as it changes', () => {
  const first = follow(undefined, shared())!
  expect(cleanMarks(first)).toEqual(first)
  const mine = { ...score(first, 'q1', { got: 15, recheck: { hope: null } }), goal: { total: 80 } }
  const next = shared(11)
  next.parts[0]!.weight = 25; next.parts[2]!.weight = 45
  const now = follow(mine, next)!
  expect(now.parts.map((p) => p.weight)).toEqual([25, 30, 45])
  expect(now.parts[0]!.items[0]).toMatchObject({ got: 15, average: 11, recheck: { hope: null } })
  expect(now.goal).toEqual({ total: 80 })
})
it('leaves a tracker you changed alone, apart from averages', () => {
  const mine = score(follow(undefined, shared())!, 'q1', { got: 15 })
  mine.parts = mine.parts.map((p) => (p.id === 'c' ? { ...p, weight: 40 } : p))
  const now = follow(mine, { ...shared(11), total: 300 })!
  expect([now.parts[2]!.weight, now.total, now.parts[0]!.items[0]!.average]).toEqual([40, 200, 11])
})
it('never drops a score without asking', () => {
  const mine = score(follow(undefined, shared())!, 'q3', { got: 9 })
  const fewer = shared(11)
  fewer.parts[0]!.items.pop()
  expect(scores(follow(mine, fewer))).toEqual({ q3: 9 })
  expect(applyScheme(mine, fewer).lost.map((i) => i.id)).toEqual(['q3'])
  const rescaled = shared()
  rescaled.parts[0]!.items[2]!.out = 10
  expect(applyScheme(mine, rescaled).lost.map((i) => i.id)).toEqual(['q3'])
  expect(scores(follow(mine, rescaled))).toEqual({ q3: 9 })
})
it('matches a tracker you typed yourself by name', () => {
  const mine: Marks = { goal: null, parts: [
    { id: 'x', kind: 'Quiz', name: 'quizzes', weight: 20, best: 2, items: [item('a', 'quiz 2', 20, { got: 8 }), item('b', 'Quiz 1', 20, { got: 12, average: 10 })] },
    { id: 'y', kind: 'Midsem', name: 'Mid sem', weight: 30, best: 1, items: [item('d', 'Mid', 60, { got: 40 })] },
  ] }
  expect(follow(mine, shared())).toEqual(mine)
  const { marks, lost } = applyScheme(mine, shared())
  expect([scores(marks), lost, marks.parts[0]!.items[0]!.average]).toEqual([{ q1: 12, q2: 8, m1: 40 }, [], 10])
})
it('fills only this semester’s courses, and settles after one go', () => {
  const s = { ...shared(), course: 'CSF213', term: '2026-2', version: 1, by: 'P', at: 0 }
  const courses = [c('2-1', 'cs f213', 4, null), c('1-1', 'CS F213', 4, 'A'), c('2-1', 'MATH F211', 3, null)]
  const filled = fillMarks(courses, '2-1', [s])
  expect(filled.map((x) => x.id)).toEqual([courses[0]!.id])
  expect(fillMarks(filled, '2-1', [s])).toEqual([])
  // Filled in for them, so there's nothing of theirs in it until they type a score.
  expect(hasScores(filled[0]!.marks)).toBe(false)
  expect(hasScores(addScore(filled[0]!.marks!, { kind: 'Midsem', got: 0, out: 60, average: null }, () => 'x')!.marks)).toBe(true)
})
it('knows the semester, even before it starts', () => {
  expect(['2026-12-26', '2027-01-07', '2027-05-18', '2027-05-24', '2027-08-01', '2026-12-18'].map(termOf)).toEqual(['2026-2', '2026-2', '2026-2', '2026-S', '2027-1', '2026-1'])
})
it('offers a switch only when the setup differs', () => {
  const mine = follow(undefined, shared())!
  expect(offer(undefined, shared())?.lost).toEqual([])
  expect(offer(mine, shared(11))).toBeNull() // averages alone aren't a different setup
  expect(offer({ ...mine, total: 300 }, shared())).not.toBeNull()
  expect(sameScheme(mine, shared())).toBe(true)
  expect(sameScheme(score(mine, 'q1', { got: 15 }), shared())).toBe(true)
  expect(sameScheme(mine, shared(11))).toBe(false)
})
