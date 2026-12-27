import { describe, expect, it } from 'vitest'
import catalog from '../src/data/catalog.json'
import charts from '../src/data/usual.json'
import timetable from '../src/data/timetable.json'
import { pastCourses } from '../src/core/setup'
import { maybe, semesterNow, usual } from '../src/data/usual'

const codes = (b: string[], s: string) => usual(b, s).map((x) => x.join('/'))

describe('usual courses', () => {
  it('only uses courses the app knows', () => {
    const known = new Set(catalog.map((c) => c[0]))
    const { new: first, ...rest } = charts
    const used = [first, ...Object.values(rest)].flatMap((c) => Object.values(c)).flat().flatMap((e) => e.split('/'))
    expect(used.filter((c) => !known.has(c))).toEqual([])
  })
  it('gives a single degree its own chart', () => {
    expect(codes(['A7'], '2-2')).toEqual(['ECON F211/MGTS F211', 'CS F211', 'CS F212', 'CS F241'])
  })
  it('puts the B.E. a year later in a dual degree, as in the Economics and Computer Science chart', () => {
    expect(codes(['B3', 'A7'], '2-1')).toEqual(codes(['B3'], '2-1'))
    expect(codes(['A7', 'B3'], '3-1').sort()).toEqual(['CS F213', 'CS F214', 'CS F215', 'CS F222', 'ECON F311', 'ECON F312', 'ECON F313'])
    expect(codes(['B3', 'A7'], '3-2').sort()).toEqual(['CS F211', 'CS F212', 'CS F241', 'ECON F341', 'ECON F342', 'ECON F343'])
    expect(codes(['B3', 'A7'], '4-2')).toEqual(['CS F303', 'CS F363', 'CS F364'])
  })
  it('uses the new first-year codes, which are in the timetable', () => {
    for (const b of ['A7', 'A1', 'B3']) expect(codes([b], '1-1').filter((c) => !(c in timetable.courses))).toEqual([])
    expect(codes(['A7'], '1-1')).toContain('EEE U111')
    expect(codes(['B3', 'A7'], '1-1')).toContain('CHEM U101')
  })
  it('offers second-semester first years courses without claiming to know which', () => {
    expect(usual(['A7'], '1-2')).toEqual([])
    expect(maybe(['A7'], '1-2')).toContain('CHEM U101')
    expect(maybe(['A7'], '1-2')).not.toContain('EEE U111')
  })
  it('has the charts of the newer branches, with units for every course', () => {
    expect(codes(['AJ'], '2-2')).toEqual(['ECON F211/MGTS F211', 'ENVS F221', 'ENVS F222', 'ENVS F223', 'ENVS F224'])
    expect(codes(['B7'], '2-2')).toEqual(['ECON F211/MGTS F211', 'SNS F241', 'SNS F242', 'SNS F243', 'SNS F244'])
    const units = (codes: string[]) => codes.reduce((n, c) => n + Number(catalog.find((x) => x[0] === c)![2]), 0)
    // the bulletin's totals for each year's core courses
    expect(units(['3-1', '3-2'].flatMap((s) => codes(['AJ'], s)))).toBe(24)
    expect(units(['3-1', '3-2'].flatMap((s) => codes(['B7'], s)))).toBe(19)
  })
  it('is empty where there is no chart', () => {
    expect(usual(['A2'], '2-2')).toEqual([])
    expect(usual([], '2-1')).toEqual([])
  })
  it('works out the semester from the joining year', () => {
    expect(semesterNow(2025, new Date(2027, 0, 11))).toBe('2-2')
    expect(semesterNow(2025, new Date(2026, 7, 5))).toBe('2-1')
    expect(semesterNow(2019, new Date(2027, 0, 11))).toBe(null)
  })
  const all = catalog as [string, string, number | null][]
  const past = (be: string, msc: string, joined: number, sem: string, has: string[] = []) => pastCourses(be, msc, joined, sem, all, (c) => has.includes(c))
  it('fills in every semester before this one, with units, and nothing from this one on', () => {
    const l = past('A7', '', 2024, '3-2')
    expect([...new Set(l.map((c) => c.sem))]).toEqual(['1-1', '1-2', '2-1', '2-2', 'S2', '3-1'])
    expect(l.filter((c) => c.sem[0] === '1').reduce((n, c) => n + c.units, 0)).toBe(37)
    expect(new Set(l.map((c) => c.code)).size).toBe(l.length)
    expect(l.every((c) => c.units > 0)).toBe(true)
    expect(past('A7', '', 2026, '1-1')).toEqual([])
    expect(past('', '', 2024, '3-1')).toEqual([])
  })
  it('uses the first year each batch had, the same courses whichever half came first', () => {
    const year = (be: string, msc: string, joined: number) => past(be, msc, joined, '2-1').map((c) => c.code).sort()
    for (const j of [2024, 2025]) expect(year('A7', '', j)).toEqual(year('A7', 'B3', j))
    expect(past('A7', '', 2025, '2-1').reduce((n, c) => n + c.units, 0)).toBe(36)
    expect(year('A7', '', 2026)).toContain('CS U111')
  })
  it('leaves out courses they already have, and takes one of a choice', () => {
    expect(past('A7', '', 2024, '3-1').filter((c) => /^(ECON|MGTS) F211/.test(c.code)).map((c) => c.code)).toEqual(['ECON F211'])
    expect(past('A7', '', 2024, '3-1', ['MGTS F211', 'CS F211']).map((c) => c.code)).not.toEqual(expect.arrayContaining(['ECON F211']))
  })
})
