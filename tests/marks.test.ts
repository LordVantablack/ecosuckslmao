import { describe, expect, it } from 'vitest'
import { addScore, afterRechecks, againstGoal, classSoFar, cleanMarks, courseTotal, isComplete, marksSoFar, need, needFor, noMarks, placeFor, range, rescore, resize, soFar, versusClass, type Item, type Marks, type Part, type PartKind } from '../src/core/marks'
import { makeBackup, readBackup } from '../src/data/backup'
import { carryOver } from '../src/data/carry'
import { c, rng } from './helpers'

let n = 0
const item = (out: number, got: number | null = null, more: Partial<Item> = {}): Item => ({ id: `i${n++}`, name: '', out, got, guess: false, average: null, ...more })
const part = (kind: PartKind, weight: number, items: Item[], best = items.length): Part => ({ id: `p${n++}`, kind, name: kind, weight, best, items })
const marks = (total: number | null, ...parts: Part[]): Marks => ({ parts, goal: total === null ? null : { total } })

describe('what you need', () => {
  it('works out the compre by hand: 30 of 60 banked, 72 wanted, so 42 of 40 is out of reach', () => {
    const m = marks(72, part('Midsem', 60, [item(90, 45)]), part('Compre', 40, [item(80)]))
    expect(need(m)).toEqual({ kind: 'impossible', best: 70 })
  })
  it('gives marks in the paper, not just a percent', () => {
    const compre = item(80)
    const r = need(marks(65, part('Midsem', 60, [item(90, 60)]), part('Compre', 40, [compre])))
    expect(r).toMatchObject({ kind: 'need', items: { [compre.id]: 50 } }) // 40 banked, 25 of 40 to go
    expect(r.kind === 'need' && r.percent).toBeCloseTo(62.5)
  })
  it('rounds up to a half mark, never down', () => {
    const q = item(7)
    const r = need(marks(50, part('Quiz', 100, [q])))
    expect(r).toMatchObject({ items: { [q.id]: 3.5 } })
    expect(need(marks(51, part('Quiz', 100, [q])))).toMatchObject({ items: { [q.id]: 4 } })
  })
  it('is safe, done or unknown when it should be', () => {
    expect(need(marks(30, part('Midsem', 60, [item(10, 5)]), part('Compre', 40, [item(10)])))).toEqual({ kind: 'safe', total: 30 })
    expect(need(marks(30, part('Midsem', 100, [item(10, 5)])))).toEqual({ kind: 'done', total: 50, reached: true })
    expect(need(marks(51, part('Midsem', 100, [item(10, 5)])))).toMatchObject({ kind: 'done', reached: false })
    expect(need(noMarks()).kind).toBe('unknown')
    expect(need(marks(null, part('Midsem', 100, [item(10)]))).kind).toBe('unknown')
    expect(need(marks(50, part('Midsem', 90, [item(10)]))).kind).toBe('unknown')
  })
  it('accepts three lots of 33.3%', () => {
    const m = marks(100, ...[1, 2, 3].map(() => part('Quiz', 33.3, [item(10, 10)])))
    expect(isComplete(m)).toBe(true)
    expect(need(m)).toMatchObject({ kind: 'done', reached: true })
  })
  it('uses guesses for the target but not for how you are doing', () => {
    const m = marks(60, part('Midsem', 50, [item(10, 8, { guess: true })]), part('Compre', 50, [item(100)]))
    expect(need(m)).toMatchObject({ kind: 'need', percent: 40 })
    expect(soFar(m)).toBeNull()
    expect(range(m)).toEqual({ low: 0, high: 100 })
  })
})

describe('best of n', () => {
  it('drops the worst', () => {
    const m = marks(null, part('Quiz', 100, [item(10, 9), item(10, 2), item(10, 7)], 2))
    expect(soFar(m)).toEqual({ percent: 80, weight: 100 })
  })
  it('counts only the slots filled so far', () => {
    const s = soFar(marks(null, part('Quiz', 30, [item(10, 5), item(10), item(10), item(10)], 3), part('Compre', 70, [item(100)])))!
    expect(s.percent).toBeCloseTo(50)
    expect(s.weight).toBeCloseTo(10)
  })
  it('says when a quiz can’t help', () => {
    const last = item(10)
    const compre = item(100)
    const r = need(marks(75, part('Quiz', 30, [item(10, 9), item(10, 9), last], 2), part('Compre', 70, [compre])))
    expect(r).toMatchObject({ kind: 'need', items: { [last.id]: null, [compre.id]: 69 } }) // 48 of 70 is 68.57
  })
})

describe('against the class average', () => {
  // 200 marks: midsem 60, best 3 of 4 quizzes of 20, compre 80
  const course = (quizzes: Item[], midsem = item(60, 42, { average: 31 })) => marks(72, part('Midsem', 30, [midsem]), part('Quiz', 30, quizzes, 3), part('Compre', 40, [item(80)]))
  const q = (got: number | null, average: number | null) => item(20, got, { average })
  it('is a plain difference in marks when the papers add up to the course total', () => {
    const v = versusClass(course([q(18, 11), q(12, 14), q(null, 9), q(15, null)]))!
    expect(v.by).toBeCloseTo(11 + 7 - 2) // the last two are missing a score or an average
    expect(v.items.map((i) => i.average)).toEqual([31, 11, 14])
  })
  it('counts three quizzes, not four, in a best 3 of 4', () => expect(versusClass(course([q(14, 10), q(14, 10), q(14, 10), q(14, 10)]))!.by).toBeCloseTo(11 + 12))
  it('scales when a paper is worth more than its marks', () => expect(versusClass({ ...marks(null, part('Midsem', 100, [item(50, 30, { average: 20 })])), total: 200 })!.by).toBeCloseTo(40))
  it('has nothing to say without both numbers, or on a guess', () => {
    expect(versusClass(marks(null, part('Quiz', 100, [item(10, 8)])))).toBeNull()
    expect(versusClass(marks(null, part('Quiz', 100, [item(10, 8, { average: 5, guess: true })])))).toBeNull()
  })
  it('works out the course total', () => {
    const m = course([q(null, null), q(null, null), q(null, null), q(null, null)])
    expect(courseTotal(m)).toBe(200)
    expect(courseTotal({ ...m, parts: m.parts.slice(0, 1) })).toBe(200)
    expect(courseTotal({ ...m, total: 300 })).toBe(300)
    expect(courseTotal(marks(null, part('Midsem', 50, [item(60)]), part('Compre', 50, [item(80)])))).toBe(100)
    expect(courseTotal(marks(null, ...[1, 2, 3].map(() => part('Quiz', 33.3, [item(20)]))))).toBe(60)
    expect(courseTotal(noMarks())).toBe(100)
  })
  it('shows what a recheck could change, without counting it yet', () => {
    const m = course([q(null, null), q(null, null), q(null, null)], item(60, 42, { average: 31, recheck: { hope: 48 } }))
    expect(versusClass(m)!.by).toBeCloseTo(11)
    expect(versusClass(afterRechecks(m)!)!.by).toBeCloseTo(17)
    const [a, b] = [need(m), need(afterRechecks(m)!)]
    expect(a.kind === 'need' && b.kind === 'need' && a.percent > b.percent).toBe(true)
    expect(afterRechecks(course([q(1, null)], item(60, 42, { recheck: { hope: null } })))).toBeNull()
  })
})

it('agrees with trying every combination, on 3,000 random courses', () => {
  const r = rng(7)
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1))
  /** Best total by trying every way to choose which items count. */
  const brute = (m: Marks, x: number) => m.parts.reduce((t, p) => {
    let most = -Infinity
    for (let mask = 0; mask < 1 << p.items.length; mask++) {
      const chosen = p.items.filter((_, i) => mask & (1 << i))
      if (chosen.length === p.best) most = Math.max(most, chosen.reduce((s, i) => s + (i.got === null ? x : i.got / i.out), 0))
    }
    return t + (p.weight * most) / p.best
  }, 0)
  const seen: Record<string, number> = {}
  for (let k = 0; k < 3000; k++) {
    const w = int(1, 98)
    const v = int(1, 99 - w)
    const blank = r() < 0.1 ? 0 : 0.5
    const m = marks(int(0, 100), ...[w, v, 100 - w - v].map((weight) => {
      const items = Array.from({ length: int(1, 5) }, () => { const out = int(1, 60); return item(out, r() < blank ? null : int(r() < 0.1 ? -out : 0, out)) })
      return part('Quiz', weight, items, int(1, items.length))
    }))
    const goal = m.goal!.total
    const a = need(m)
    seen[a.kind] = (seen[a.kind] ?? 0) + 1
    if (a.kind === 'safe') expect(brute(m, 0)).toBeGreaterThanOrEqual(goal - 1e-6)
    else if (a.kind === 'impossible') expect(brute(m, 1)).toBeLessThan(goal)
    else if (a.kind === 'done') expect(a.reached).toBe(brute(m, 0) >= goal - 1e-6)
    else if (a.kind === 'need') {
      expect(brute(m, a.percent / 100)).toBeCloseTo(goal, 5)
      expect(brute(m, a.percent / 100 - 1e-4)).toBeLessThan(goal)
      // Getting exactly the marks shown, and zero where it says it won't count, is enough.
      const done = { ...m, parts: m.parts.map((p) => ({ ...p, items: p.items.map((i) => (i.got === null ? { ...i, got: a.items[i.id] ?? 0 } : i)) })) }
      expect(brute(done, 0)).toBeGreaterThanOrEqual(goal - 1e-6)
    } else throw new Error('should be known')
  }
  for (const k of ['safe', 'impossible', 'done', 'need']) expect(seen[k]).toBeGreaterThan(50)
})

describe('calendar evals', () => {
  const quizzes = (...outs: number[]) => marks(50, part('Quiz', 40, outs.map((o, i) => item(o, null, { name: `Quiz ${i + 1}` }))), part('Compre', 60, [item(80, null, { name: 'Compre' })]))
  it('finds the item by name or type', () => {
    expect(needFor(quizzes(20, 10), { kind: 'Quiz', title: 'quiz-2' })).toMatchObject({ marks: 5, item: { name: 'Quiz 2' } })
    expect(needFor(quizzes(20), { kind: 'Compre', title: '' })).toMatchObject({ marks: 40 })
    expect(needFor(quizzes(20, 20), { kind: 'Quiz', title: '' })).toMatchObject({ marks: 10 })
  })
  it('stays quiet rather than guess', () => {
    expect(needFor(quizzes(20, 10), { kind: 'Quiz', title: '' })).toBeNull()
    expect(needFor(quizzes(20, 20), { kind: 'Quiz', title: 'Quiz 5' })).toBeNull()
    expect(needFor(quizzes(20), { kind: 'Midsem', title: '' })).toBeNull()
    expect(needFor(undefined, { kind: 'Quiz', title: '' })).toBeNull()
  })
})

it('keeps the old score when a recheck changes it', () => {
  const sent = item(60, 42, { recheck: { hope: 48 } })
  const back = rescore(sent, 45)
  expect(back).toMatchObject({ got: 45, before: 42 })
  expect(back).not.toHaveProperty('recheck')
  expect(rescore(back, 46)).toMatchObject({ got: 46, before: 42 })
  expect(rescore(sent, 42)).toEqual(sent)
  expect(rescore(sent, null)).not.toHaveProperty('before')
  expect(rescore(item(60, 42), 45)).not.toHaveProperty('before')
  const m = marks(null, part('Midsem', 100, [back]))
  expect(cleanMarks(m)).toEqual(m)
})

describe('saving', () => {
  const good = { ...marks(72, part('Quiz', 100, [item(10, 7.5, { average: 5, recheck: { hope: 9 } }), item(10)], 1)), total: 200 }
  it('comes back the same from a backup', () => {
    const list = [{ ...c('1-1', 'CS F111', 4, null), marks: good }, c('1-1', 'X', 3, 'A')]
    expect(readBackup(makeBackup(list))).toEqual(list)
  })
  const broken: [string, (m: any) => void][] = [
    ['more marks than the paper has', (m) => (m.parts[0].items[0].got = 11)],
    ['text marks', (m) => (m.parts[0].items[0].got = '7')],
    ['a paper out of zero', (m) => (m.parts[0].items[0].out = 0)],
    ['best 3 of 2', (m) => (m.parts[0].best = 3)],
    ['an empty part', (m) => (m.parts[0].items = [])],
    ['a weight over 100', (m) => (m.parts[0].weight = 101)],
    ['duplicate ids', (m) => (m.parts[0].items[1].id = m.parts[0].items[0].id)],
    ['a recheck above full marks', (m) => (m.parts[0].items[0].recheck.hope = 11)],
    ['a course out of zero', (m) => (m.total = 0)],
    ['a missing goal', (m) => delete m.goal],
  ]
  for (const [name, spoil] of broken) it(`refuses ${name}`, () => {
    const m = structuredClone(good)
    spoil(m)
    expect(cleanMarks(m)).toBeNull()
    expect(() => readBackup(makeBackup([{ ...c('1-1', 'X', 3, null), marks: m }]))).toThrow('marks')
  })
  it('drops a recheck on a paper with no score', () => {
    const m = structuredClone(good)
    m.parts[0]!.items[0]!.got = null
    expect(cleanMarks(m)!.parts[0]!.items[0]).not.toHaveProperty('recheck')
  })
  it('keeps marks and sections when a semester is imported again', () => {
    const old = [{ ...c('1-1', 'CS F111', 4, null), marks: good, picks: { L: 1 } }, { ...c('1-2', 'EEE F111', 3, null), marks: good }]
    const [a, b] = carryOver(old, [c('1-1', 'csf111', 4, 'A'), c('1-1', 'EEE F111', 3, 'B')])
    expect(a).toMatchObject({ grade: 'A', marks: good, picks: { L: 1 } })
    expect(b).not.toHaveProperty('marks')
  })
})

describe('changing how many there are', () => {
  let k = 0
  const id = () => `n${k++}`
  it('adds and names new ones, keeping marks', () => {
    const one = resize([], 1, 'Quiz', 10, id)!
    const three = resize([{ ...one[0]!, got: 7 }], 3, 'Quiz', 20, id)!
    expect(three.map((i) => [i.name, i.out, i.got])).toEqual([['Quiz 1', 10, 7], ['Quiz 2', 20, null], ['Quiz 3', 20, null]])
  })
  it('won’t drop one that has marks', () => expect(resize([item(10), item(10, 4)], 1, 'Quiz', 10, id)).toBeNull())
})

describe('a goal is only a total', () => {
  it('drops the grade that older versions saved with it', () => {
    const old = { parts: [], goal: { total: 70, grade: 'A-' } }
    expect(cleanMarks(old)).toEqual({ parts: [], goal: { total: 70 } })
  })
})

describe('scores before the handout', () => {
  let k = 0
  const id = () => `s${k++}`
  const add = (m: Marks, kind: PartKind, got: number, out: number, average: number | null = null, own?: string) => addScore(m, { kind, got, out, average, own }, id)!.marks
  it('takes scores with no weights, and says nothing it can’t know', () => {
    let m = add(noMarks(), 'Quiz', 13, 20, 10.5)
    m = add(m, 'Quiz', 15, 20)
    m = add(m, 'Midsem', 43, 60, 35)
    expect(m.parts.map((p) => [p.name, p.weight, p.best, p.items.map((i) => i.name)])).toEqual([['Quiz', 0, 2, ['Quiz 1', 'Quiz 2']], ['Midsem', 0, 1, ['Midsem']]])
    expect(marksSoFar(m)).toEqual({ got: 71, out: 100 })
    expect(versusClass(m)!.by).toBeCloseTo(10.5)
    expect(soFar(m)).toBeNull()
    expect(classSoFar(m)).toBeNull()
    expect(need({ ...m, goal: { total: 70 } }).kind).toBe('unknown')
    expect(cleanMarks(m)).toEqual(m)
  })
  it('isn’t complete while a part has no weight, even if the rest add to 100', () => {
    expect(isComplete(marks(null, part('Compre', 100, [item(80)]), part('Quiz', 0, [item(10)])))).toBe(false)
  })
  it('names the student’s own kinds, and needs a name', () => {
    const m = add(noMarks(), 'Other', 5, 10, null, 'Viva')
    expect(add(m, 'Other', 6, 10, null, 'viva').parts.map((p) => p.items.map((i) => i.name))).toEqual([['Viva', 'Viva 2']])
    expect(addScore(noMarks(), { kind: 'Other', own: ' ', got: 1, out: 2, average: null }, id)).toBeNull()
    expect(addScore(noMarks(), { kind: 'Quiz', got: 21, out: 20, average: null }, id)).toBeNull()
  })
})

describe('adding a score to a course that is set up', () => {
  const quiz2 = item(20, null, { name: 'Quiz 2' })
  const m = marks(70, part('Quiz', 20, [item(20, 13, { average: 10.5 }), quiz2]), part('Midsem', 30, [item(60, 43, { average: 35 })]), part('Lab', 10, [item(20)]), part('Compre', 40, [item(80)]))
  it('fills the paper that was waiting and compares it with the goal', () => {
    expect(placeFor(m, 'Quiz')).toMatchObject({ name: 'Quiz 2', worth: 10, item: quiz2 })
    const r = addScore(m, { kind: 'Quiz', got: 15, out: 20, average: null, recheck: true }, () => 'x')!
    expect(r.item).toMatchObject({ id: quiz2.id, got: 15, recheck: { hope: null } })
    expect(againstGoal(m, r.item)).toBe(1) // it asked for 14
    expect(marksSoFar(m)).toEqual({ got: 56, out: 80 })
    expect(classSoFar(m)).toBeCloseTo((10 * 0.525 + 30 * (35 / 60)) / 0.4)
  })
  it('doesn’t compare papers of different totals, or without a goal', () => {
    expect(againstGoal(m, { ...quiz2, got: 8, out: 10 })).toBeNull()
    expect(againstGoal({ ...m, goal: null }, { ...quiz2, got: 15 })).toBeNull()
  })
  it('makes room for one more than the handout said', () => {
    const r = addScore(m, { kind: 'Midsem', got: 5, out: 10, average: null }, () => 'x')!.marks
    expect(placeFor(m, 'Midsem')).toMatchObject({ name: 'Midsem 2', worth: 15, item: null })
    expect(r.parts[1]).toMatchObject({ weight: 30, best: 2 })
    // Best 1 of 2 stays best 1.
    const best = marks(null, part('Quiz', 100, [item(10, 5), item(10, 6)], 1))
    expect(addScore(best, { kind: 'Quiz', got: 9, out: 10, average: null }, () => 'y')!.marks.parts[0]).toMatchObject({ best: 1 })
  })
})
