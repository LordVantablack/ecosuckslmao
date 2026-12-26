import { describe, expect, it } from 'vitest'
import { cgpa } from '../src/core/cgpa'
import { LETTERS } from '../src/core/grades'
import { plan } from '../src/core/planner'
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
