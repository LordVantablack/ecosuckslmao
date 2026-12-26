import { describe, expect, it } from 'vitest'
import { cgpa, expectedCgpa, show } from '../src/core/cgpa'
import { LETTERS } from '../src/core/grades'
import { cleanBeyond, currentSem, guessLater, outlook, plan, planBeyond, sgpaFor } from '../src/core/planner'
import type { Course } from '../src/core/types'
import { c, rng } from './helpers'

const done = (units: number, grade: 'A' | 'B' | 'C') => c('1-1', `DONE ${grade}`, units, grade)

describe('planner', () => {
  it('has nothing to say without ungraded courses', () => {
    expect(plan({ courses: [done(20, 'B')], sem: '1-2', target: 9 }).kind).toBe('nothing')
  })
  it('works out the average needed', () => {
    const p = plan({ courses: [done(20, 'B'), c('1-2', 'X', 10, null), c('1-2', 'Y', 10, null)], sem: '1-2', target: 8.5 })
    expect(p).toMatchObject({ kind: 'possible', needed: 9 })
  })
  it('says when even straight As fall short', () => {
    expect(plan({ courses: [done(60, 'C'), c('1-2', 'X', 3, null)], sem: '1-2', target: 9 }).kind).toBe('impossible')
  })
  it('says when the target is already safe', () => {
    expect(plan({ courses: [done(60, 'A'), c('1-2', 'X', 3, null)], sem: '1-2', target: 8 }).kind).toBe('safe')
  })
  it('a repeat gives back its old grade first', () => {
    const l = [c('1-1', 'X', 3, 'E'), c('1-1', 'Y', 3, 'A'), c('2-1', 'X', 3, null)]
    expect(plan({ courses: l, sem: '2-1', target: 9 })).toMatchObject({ kind: 'possible', needed: 8 })
  })
  it('keeps pinned grades', () => {
    const x = c('1-2', 'X', 5, null), y = c('1-2', 'Y', 5, null)
    const p = plan({ courses: [x, y], sem: '1-2', target: 8, pinned: { [x.id]: 'C' } })
    if (p.kind !== 'possible') throw new Error(p.kind)
    for (const o of p.options) expect(o.grades).toMatchObject({ [x.id]: 'C', [y.id]: 'A' })
  })
  it('offers different strategies, each true to its name', () => {
    const l = [c('1-1', 'P', 3, 'A'), c('1-1', 'Q', 3, 'B-'), c('1-2', 'W', 4, null), c('1-2', 'X', 3, null), c('1-2', 'Y', 3, null), c('1-2', 'Z', 1, null)]
    const p = plan({ courses: l, sem: '1-2', target: 8.7 })
    if (p.kind !== 'possible') throw new Error(p.kind)
    const got = Object.fromEntries(p.options.map((o) => [o.strategy, l.slice(2).map((x) => o.grades[x.id])]))
    expect(got).toEqual({ steady: ['A-', 'A-', 'A-', 'B'], small: ['A', 'B-', 'A', 'C'], big: ['B-', 'A', 'A', 'A-'] })
  })
  it('every option it offers really reaches the target, on 2,000 random cases', () => {
    const r = rng(3)
    for (let i = 0; i < 2000; i++) {
      const l: Course[] = []
      for (let k = 0; k < 12; k++) l.push(c('1-1', `P${k}`, 1 + Math.floor(r() * 5), LETTERS[Math.floor(r() * 8)]!))
      for (let k = 0; k < 1 + r() * 8; k++) l.push(c('2-1', r() < 0.2 ? `P${k}` : `N${k}`, 1 + Math.floor(r() * 5), null))
      const target = Math.round((5 + r() * 5) * 100) / 100
      const p = plan({ courses: l, sem: '2-1', target })
      if (p.kind !== 'possible') continue
      expect(p.options.length).toBeGreaterThan(0)
      for (const o of p.options) {
        const t = cgpa(l.map((x) => (o.grades[x.id] ? { ...x, grade: o.grades[x.id]! } : x)))
        expect(t).toEqual(o.cgpa)
        expect(t.points / t.units).toBeGreaterThanOrEqual(target - 1e-9)
      }
    }
  })
})

describe('planning past this semester', () => {
  // 80 units at 8.00 so far, 20 open now.
  const l = [c('1-1', 'P', 80, 'B'), c('3-1', 'X', 20, null)]
  it('gives the average needed from here when this semester is not enough', () => {
    expect(plan({ courses: l, sem: '3-1', target: 8.6 }).kind).toBe('impossible')
    // 8.6 x 160 units = 1376, less 640 earned, over 80 units.
    const p = planBeyond({ courses: l, sem: '3-1', target: 8.6 }, { sems: 3, units: 20 })
    expect(p.kind).toBe('possible')
    expect(p.needed).toBeCloseTo(9.2)
  })
  it('says when straight As to the end still fall short', () => {
    expect(planBeyond({ courses: l, sem: '3-1', target: 9.5 }, { sems: 3, units: 20 })).toMatchObject({ kind: 'impossible', best: { points: 1440, units: 160 } })
  })
  it('agrees with the one-semester planner when no semesters are left', () => {
    const one = plan({ courses: l, sem: '3-1', target: 8.2 })
    const all = planBeyond({ courses: l, sem: '3-1', target: 8.2 }, { sems: 0, units: 20 })
    if (one.kind === 'nothing') throw new Error()
    expect(all.needed).toBeCloseTo(one.needed)
    expect(all.kind).toBe(one.kind)
  })
  it('works once every grade is in, and has nothing to say after the last semester', () => {
    const done = [c('4-2', 'P', 80, 'B')]
    expect(planBeyond({ courses: done, sem: '4-2', target: 9 }, { sems: 0, units: 20 }).kind).toBe('nothing')
    expect(planBeyond({ courses: [c('3-2', 'P', 80, 'B')], sem: '3-2', target: 8.5 }, { sems: 2, units: 20 }).needed).toBeCloseTo(9.5)
  })
  it('a repeat gives back its old grade here too', () => {
    const r = [c('1-1', 'X', 3, 'E'), c('1-1', 'Y', 3, 'A'), c('2-1', 'X', 3, null)]
    expect(planBeyond({ courses: r, sem: '2-1', target: 9 }, { sems: 0, units: 0 }).needed).toBeCloseTo(8)
  })
  it('plans the latest semester still waiting for grades', () => {
    expect(currentSem([])).toBe(null)
    expect(currentSem([c('1-1', 'P', 3, null), c('2-1', 'Q', 3, 'A')])).toBe('1-1')
    expect(currentSem([c('1-1', 'P', 3, 'A'), c('2-1', 'Q', 3, 'A')])).toBe('2-1')
    expect(currentSem(l)).toBe('3-1')
  })
  it('guesses the semesters left and the usual load', () => {
    expect(guessLater([c('1-1', 'P', 18, 'A'), c('1-2', 'Q', 21, 'A'), c('S1', 'R', 5, 'A')], '1-2')).toEqual({ sems: 6, units: 20 })
    expect(guessLater([], '4-2')).toEqual({ sems: 0, units: 20 })
    expect(guessLater([c('5-1', 'P', 20, null)], '5-1').sems).toBe(1)
  })
})

describe('where the student’s own expected grades lead', () => {
  const x = (code: string, units: number, expected?: Course['expected']) => ({ ...c('2-2', code, units, null), ...(expected && { expected }) })
  // 470 points over 60 units is 7.83.
  const past = [c('2-1', 'P', 50, 'B'), c('2-1', 'Q', 10, 'B-')]
  const now = [x('DS', 4, 'A-'), x('MP', 4, 'B'), x('EC', 3, 'A-'), x('DB', 4, 'B'), x('LO', 3, 'A-')]
  it('says what SGPA the target takes, with or without some grades in', () => {
    const all = [...past, ...now, x('MA', 3)]
    expect(sgpaFor({ courses: all, sem: '2-2', target: 8 })).toBeCloseTo(178 / 21)
    expect(sgpaFor({ courses: all.map((y) => (y.code === 'DS' ? { ...y, grade: 'C' as const } : y)), sem: '2-2', target: 8 })).toBeCloseTo(178 / 21)
    expect(sgpaFor({ courses: past, sem: '2-2', target: 8 })).toBeNull()
  })
  it('gives the lowest grade that works for the last blank, and never fills it in', () => {
    const o = outlook({ courses: [...past, ...now, x('MA', 3)], sem: '2-2', target: 8 })
    expect(o).toMatchObject({ kind: 'one', course: { code: 'MA' }, grade: 'B' })
    expect(o.kind === 'one' && show(o.cgpa)).toBe('8.00')
    expect(outlook({ courses: [...past, ...now, x('MA', 3)], sem: '2-2', target: 8.3 })).toMatchObject({ kind: 'one', grade: null })
  })
  it('adds them up once every course has one', () => {
    const l = [...past, ...now, x('MA', 3, 'C')]
    const o = outlook({ courses: l, sem: '2-2', target: 8 })
    expect(o).toMatchObject({ kind: 'all', reached: false, cgpa: expectedCgpa(l) })
    expect(outlook({ courses: l, sem: '2-2', target: 7.9 })).toMatchObject({ reached: true })
  })
  it('gives only an average while several are blank', () => {
    const l = [...past, x('A1', 10), x('A2', 5), x('A3', 5, 'B')]
    expect(outlook({ courses: l, sem: '2-2', target: 8 })).toMatchObject({ kind: 'some', needed: (8 * 80 - 470 - 40) / 15 })
    expect(outlook({ courses: past, sem: '2-2', target: 8 }).kind).toBe('nothing')
  })
  it('a real grade beats the expected one', () => {
    expect(expectedCgpa([{ ...c('1-1', 'A', 3, 'C'), expected: 'A' }])).toEqual({ points: 18, units: 3 })
  })
})

it('ignores a saved plan with numbers that make no sense', () => {
  expect(cleanBeyond(undefined)).toEqual({})
  expect(cleanBeyond({ target: 11, sems: 2.5, units: 20 })).toEqual({ units: 20 })
})
