import { describe, expect, it } from 'vitest'
import { autoPick, endOf, examClashes, exams, startOf, undecided, week, type Offering, type Taken, type Timetable } from '../src/core/timetable'
import data from '../src/data/timetable.json'

const o = (s: Offering['s'], m: Offering['m'] = null, c: Offering['c'] = null): Offering => ({ t: '', u: 3, m, c, s })
const t = (code: string, offering: Offering, picks = {}): Taken => ({ id: code, code, offering, picks })

describe('week', () => {
  it('joins back-to-back hours', () => {
    expect(week([t('A', o([['P', 1, '', [[1, 7], [1, 8], [1, 9]], 'X']]))])).toMatchObject([{ day: 1, from: 7, to: 10, clash: false }])
  })
  it('marks overlaps on both sides', () => {
    const w = week([t('A', o([['L', 1, '', [[0, 2]], '']])), t('B', o([['L', 1, '', [[0, 2], [0, 3]], '']]))])
    expect(w.map((b) => b.clash)).toEqual([true, true])
  })
  it('leaves a course out until a section is chosen', () => {
    const two = o([['L', 1, '', [[0, 2]], ''], ['L', 2, '', [[0, 3]], '']])
    expect(week([t('A', two)])).toEqual([])
    expect(undecided(two, {})).toEqual(['L'])
    expect(week([t('A', two, { L: 2 })])).toMatchObject([{ from: 3 }])
  })
  it('shows the right clock times', () => {
    expect([startOf(1), endOf(2), startOf(5), startOf(6), endOf(11)]).toEqual(['8:00 AM', '8:50 AM', '12:00 PM', '1:00 PM', '5:50 PM'])
  })
})

describe('picking sections', () => {
  const a = o([['L', 1, '', [[0, 2]], ''], ['L', 2, '', [[0, 3]], '']])
  const b = o([['L', 1, '', [[0, 2]], '']])
  it('works around fixed classes', () => expect(autoPick([t('A', a), t('B', b)])!.A).toEqual({ L: 2 }))
  it("keeps the student's own choice", () => expect(autoPick([t('A', a, { L: 1 }), t('C', o([['L', 1, '', [[0, 5]], '']]))])!.A).toEqual({ L: 1 }))
  it('says so when it cannot be done', () => expect(autoPick([t('A', o([['L', 1, '', [[0, 2]], ''], ['L', 2, '', [[0, 2]], '']])), t('B', b)])).toBeNull())
  it('finds a clash-free week from the real timetable', () => {
    const real = (data as unknown as Timetable).courses
    const taken = ['MATH F211', 'CS F213', 'CS F215', 'CS F222', 'ECON F211'].filter((c) => real[c]).map((c) => t(c, real[c]!))
    expect(taken.length).toBeGreaterThan(3)
    const p = autoPick(taken)!
    expect(week(taken.map((x) => ({ ...x, picks: p[x.id]! }))).some((x) => x.clash)).toBe(false)
  })
})

it('flags exams that overlap, not ones that only share a day', () => {
  const rows = exams([
    t('A', o([], ['2026-10-05', '09:30', '11:00'])), t('B', o([], ['2026-10-05', '10:30', '12:00'])), t('C', o([], ['2026-10-05', '14:00', '15:30'])), t('D', o([], ['2026-10-05'])),
  ])
  expect(Object.fromEntries(rows.map((r) => [r.code, r.clash]))).toEqual({ A: true, B: true, C: false, D: false })
})

it('groups exams that clash, by when they are', () => {
  const list = [
    t('A', o([], ['2026-10-05', '09:30', '11:00'], ['2026-12-14', '10:00', '13:00'])), t('B', o([], ['2026-10-05', '11:00', '12:00'], ['2026-12-14', '10:00'])),
    t('C', o([], ['2026-10-05'], ['2026-12-14', '12:00', '14:00'])), t('D', o([], null, ['2026-12-14', '15:00', '18:00'])),
  ]
  expect(examClashes(list).map((g) => g.map((r) => `${r.code} ${r.name}`))).toEqual([['B Compre', 'A Compre', 'C Compre']])
  expect(examClashes([list[0]!, list[3]!])).toEqual([])
})

it('the timetable file is sound', () => {
  for (const [code, c] of Object.entries((data as unknown as Timetable).courses)) {
    expect(code).toMatch(/^[A-Z]{2,5} [A-Z]\d{3}[A-Z]?$/)
    for (const e of [c.m, c.c]) if (e) expect(e.join(' ')).toMatch(/^20\d\d-\d\d-\d\d( \d\d:\d\d \d\d:\d\d)?$/)
    for (const s of c.s) for (const [d, h] of s[3]) expect(d >= 0 && d < 6 && h >= 1 && h <= 12).toBe(true)
  }
})
