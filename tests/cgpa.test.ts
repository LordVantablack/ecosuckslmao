import { describe, expect, it } from 'vitest'
import { cgpa, expectedCgpa, expectedSgpa, history, withGuesses, mixesUnitsAndHours, sgpa, show } from '../src/core/cgpa'
import { LETTERS, OTHER } from '../src/core/grades'
import { SEMESTERS } from '../src/core/semesters'
import type { Course, Grade } from '../src/core/types'
import { c, rng } from './helpers'

describe('basics', () => {
  it('weights grades by units', () => {
    const l = [c('1-1', 'MATH F111', 3, 'A'), c('1-1', 'CS F111', 4, 'B'), c('1-1', 'BIO F110', 1, 'C-')]
    expect(sgpa(l, '1-1')).toEqual({ points: 67, units: 8 })
    expect(show(cgpa(l))).toBe('8.38') // 8.375
  })
  it('an E counts, at 2 points', () => {
    expect(show(cgpa([c('1-1', 'X', 3, 'E'), c('1-1', 'Y', 3, 'A')]))).toBe('6.00')
  })
  it('shows a dash when nothing is graded', () => {
    expect(show(cgpa([]))).toBe('–')
    expect(show(cgpa([c('1-1', 'X', 3, null)]))).toBe('–')
  })
  it('zero-unit courses change nothing', () => {
    expect(show(cgpa([c('1-1', 'X', 0, 'E'), c('1-1', 'Y', 3, 'A')]))).toBe('10.00')
  })
  it('rounds halves up without float slop', () => {
    expect(show({ points: 1005, units: 200 })).toBe('5.03') // 5.025
    expect(show({ points: 1711, units: 200 })).toBe('8.56') // 8.555
    expect(show({ points: 1195, units: 155 })).toBe('7.71')
  })
})

describe('reports and non-letter grades', () => {
  for (const { grade } of OTHER) {
    it(`${grade} adds no points and no units`, () => {
      expect(cgpa([c('1-1', 'X', 5, grade), c('1-1', 'Y', 3, 'B')])).toEqual({ points: 24, units: 3 })
    })
    it(`a later ${grade} leaves the earlier grade standing`, () => {
      expect(cgpa([c('1-1', 'X', 3, 'D'), c('2-1', 'X', 3, grade)])).toEqual({ points: 12, units: 3 })
    })
  }
})

describe('repeats', () => {
  it('the new grade replaces the old', () => {
    expect(cgpa([c('1-1', 'X', 3, 'D'), c('2-1', 'X', 3, 'A')])).toEqual({ points: 30, units: 3 })
  })
  it('even when it is worse', () => {
    expect(cgpa([c('1-1', 'X', 3, 'B'), c('2-1', 'X', 3, 'D')])).toEqual({ points: 12, units: 3 })
  })
  it('goes by semester, not by the order they were typed in', () => {
    expect(cgpa([c('2-1', 'X', 3, 'A'), c('1-1', 'X', 3, 'D')])).toEqual({ points: 30, units: 3 })
  })
  it('a summer repeat beats second year first sem, not the other way round', () => {
    expect(cgpa([c('S1', 'X', 3, 'B'), c('1-2', 'X', 3, 'D')])).toEqual({ points: 24, units: 3 })
    expect(cgpa([c('S1', 'X', 3, 'B'), c('2-1', 'X', 3, 'D')])).toEqual({ points: 12, units: 3 })
  })
  it('matches codes however they are spaced', () => {
    expect(cgpa([c('1-1', 'CS F111', 4, 'D'), c('2-1', 'csf111', 4, 'A')]).units).toBe(4)
  })
  it('letter, NC, then letter again: the last letter counts', () => {
    expect(cgpa([c('1-1', 'X', 3, 'E'), c('1-2', 'X', 3, 'NC'), c('2-1', 'X', 3, 'B')])).toEqual({ points: 24, units: 3 })
  })
  it("the old semester's SGPA is not rewritten", () => {
    const l = [c('1-1', 'X', 3, 'D'), c('1-1', 'Y', 3, 'A'), c('2-1', 'X', 3, 'A')]
    expect(show(sgpa(l, '1-1'))).toBe('7.00')
    expect(history(l).map((h) => show(h.cgpa))).toEqual(['7.00', '10.00'])
  })
  it('two courses without a code are not a repeat', () => {
    expect(cgpa([c('1-1', '', 3, 'A'), c('1-2', '', 3, 'B')]).units).toBe(6)
  })
})

it('flags a record that mixes units and credit hours', () => {
  expect(mixesUnitsAndHours([c('1-1', 'CS U101', 4, 'A')])).toBe(false)
  expect(mixesUnitsAndHours([c('1-1', 'CS U101', 4, 'A'), c('1-1', 'CS F111', 4, 'A')])).toBe(true)
})

/** Written a different way on purpose: walk time forwards, overwrite, then sum. */
function secondOpinion(l: Course[]) {
  const P: Record<string, number> = { A: 10, 'A-': 9, B: 8, 'B-': 7, C: 6, 'C-': 5, D: 4, E: 2 }
  const held: Record<string, [number, number]> = {}
  for (const s of SEMESTERS)
    for (const x of l.filter((y) => y.sem === s)) if (x.grade && x.grade in P) held[x.code] = [x.units, P[x.grade]!]
  const v = Object.values(held)
  return { points: v.reduce((n, [u, p]) => n + u * p, 0), units: v.reduce((n, [u]) => n + u, 0) }
}
it('agrees with a second calculation on 5,000 random transcripts', () => {
  const r = rng(7)
  const any = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]!
  const grades: (Grade | null)[] = [...LETTERS, ...LETTERS, ...OTHER.map((o) => o.grade), null]
  for (let i = 0; i < 5000; i++) {
    const l = Array.from({ length: Math.floor(r() * 50) }, () =>
      c(any(SEMESTERS), `X F${100 + Math.floor(r() * 30)}`, 1 + Math.floor(r() * 5), any(grades)))
    expect(cgpa(l)).toEqual(secondOpinion(l))
    const h = history(l)
    if (h.length) expect(h.at(-1)!.cgpa).toEqual(cgpa(l))
  }
})

it('expected grades give their own SGPA and never touch the real one', () => {
  const l: Course[] = [{ ...c('2-1', 'X', 3, 'A'), expected: 'B' }, { ...c('2-1', 'Y', 1, null), expected: 'C' }, c('2-1', 'Z', 4, null), { ...c('1-1', 'W', 4, 'B'), expected: 'A' }]
  expect(show(expectedSgpa(l, '2-1'))).toBe('7.50')
  expect(show(sgpa(l, '2-1'))).toBe('10.00')
  expect(show(cgpa(l))).toBe('8.86')
})

it('a dropped course counts for nothing, even with an expected grade, and an earlier grade in it stands', () => {
  const l: Course[] = [c('1-1', 'X', 3, 'B'), { ...c('2-1', 'X', 3, 'W'), expected: 'E' }, { ...c('2-1', 'Y', 3, null), expected: 'A' }]
  expect(show(cgpa(l))).toBe('8.00')
  expect(show(expectedCgpa(l))).toBe('9.00')
  expect(show(expectedSgpa(l, '2-1'))).toBe('10.00')
})

it('a course the app filled in counts as its starting grade until the real one is in, and only there', () => {
  const l: Course[] = [{ ...c('1-1', 'X', 3, null), expected: 'A', guess: true }, c('1-1', 'Y', 3, 'B'), { ...c('2-1', 'Z', 3, null), expected: 'E' }]
  expect(show(cgpa(l))).toBe('8.00')
  expect(show(cgpa(withGuesses(l)))).toBe('9.00')
})
