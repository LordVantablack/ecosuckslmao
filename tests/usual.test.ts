import { describe, expect, it } from 'vitest'
import catalog from '../src/data/catalog.json'
import charts from '../src/data/usual.json'
import timetable from '../src/data/timetable.json'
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
  it('is empty where there is no chart', () => {
    expect(usual(['AJ'], '2-2')).toEqual([])
    expect(usual([], '2-1')).toEqual([])
  })
  it('works out the semester from the joining year', () => {
    expect(semesterNow(2025, new Date(2027, 0, 11))).toBe('2-2')
    expect(semesterNow(2025, new Date(2026, 7, 5))).toBe('2-1')
    expect(semesterNow(2019, new Date(2027, 0, 11))).toBe(null)
  })
})
