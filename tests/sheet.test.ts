import { describe, expect, it } from 'vitest'
import { readSheet, type Bit } from '../src/core/sheet'

/** Lays text out like the sheet: [x, y, text] */
const lay = (rows: [number, number, string][], page = 1): Bit[] => rows.map(([x, y, text]) => ({ x, y, text, w: text.length * 5, page }))
const row = (x: number, y: number, code: string, title: string, units: string, grade = '', tag = ''): [number, number, string][] =>
  ([[x, y, code], [x + 50, y, title], [x + 200, y, units], [x + 225, y, grade], [x + 250, y, tag]] as [number, number, string][]).filter((r) => r[2])
const HEADS: [number, number, string][] = [[90, 50, 'FIRST SEMESTER 2024-2025'], [390, 50, 'SECOND SEMESTER 2024-2025']]
const short = (b: Bit[]) => readSheet(b).courses.map((c) => [c.sem, c.code, c.units, c.grade])

describe('performance sheet', () => {
  it('reads two semesters side by side', () => {
    const b = lay([[20, 20, 'Name: X CGPA: 8.25'], ...HEADS, ...row(20, 70, 'CS F111', 'COMPUTER PROGRAMMING', '4.0', 'A-'), ...row(320, 70, 'MATH F112', 'MATHEMATICS II', '3.0', 'B')])
    expect(short(b)).toEqual([['1-1', 'CS F111', 4, 'A-'], ['1-2', 'MATH F112', 3, 'B']])
    expect(readSheet(b)).toMatchObject({ cgpa: 8.25, unread: [] })
  })
  it('keeps the right column when the left one has run out', () => {
    expect(short(lay([...HEADS, ...row(320, 70, 'BIO F110', 'LAB', '1.0', 'A')]))).toEqual([['1-2', 'BIO F110', 1, 'A']])
  })
  it('keeps the right heading when only the left column starts a new semester', () => {
    const b = lay([...HEADS, ...row(20, 70, 'CS F111', 'X', '4', 'A'), [90, 82, 'FIRST SEMESTER 2025-2026'], ...row(20, 94, 'CS F213', 'Y', '4', 'B'), ...row(320, 94, 'MATH F112', 'Z', '3', 'B')])
    expect(short(b)).toEqual([['1-1', 'CS F111', 4, 'A'], ['2-1', 'CS F213', 4, 'B'], ['1-2', 'MATH F112', 3, 'B']])
  })
  it('gives a heading between two columns the whole page', () => {
    expect(short(lay([...HEADS, [260, 82, 'SUMMER TERM 2024-2025'], ...row(20, 94, 'CS F213', 'Y', '4', 'B')]))).toEqual([['S1', 'CS F213', 4, 'B']])
  })
  it('counts a year taken off', () => {
    const b = lay([[90, 50, 'FIRST SEMESTER 2023-2024'], ...row(20, 60, 'AA F101', 'X', '3', 'A'), [90, 80, 'FIRST SEMESTER 2025-2026'], ...row(20, 90, 'AA F102', 'X', '3', 'A')])
    expect(readSheet(b).courses.map((c) => c.sem)).toEqual(['1-1', '3-1'])
  })
  it('reads grades written as words', () => {
    expect(short(lay([...HEADS, ...row(20, 70, 'BITS K101', 'PE', '1', 'Good'), ...row(20, 82, 'BITS K102', 'PE', '1', 'POOR')]))).toEqual([['1-1', 'BITS K101', 1, 'GD'], ['1-1', 'BITS K102', 1, 'PR']])
  })
  it('never moves a grade onto the course above or below', () => {
    const b = lay([...HEADS, ...row(20, 70, 'CS F111', 'X', '4.0'), ...row(20, 82, 'CS F211', 'Y', '4.0', 'D')])
    expect(short(b)).toEqual([['1-1', 'CS F111', 4, null], ['1-1', 'CS F211', 4, 'D']])
  })
  it('tells the name "Mathematics I" from the grade I', () => {
    expect(short(lay([...HEADS, ...row(20, 70, 'MATH F111', 'MATHEMATICS I', '3.0', 'B-'), ...row(20, 82, 'MATH F113', 'STATS I', '3.0', 'I')])))
      .toEqual([['1-1', 'MATH F111', 3, 'B-'], ['1-1', 'MATH F113', 3, 'I']])
  })
  it('ignores tags, reads half units, NC and odd codes', () => {
    const b = lay([...HEADS, ...row(20, 70, 'HSS F234', 'SOCIOLOGY', '3.0', 'A', 'HEL'), ...row(20, 82, 'BITS K101', 'PE', '0.5', 'GD'), ...row(20, 94, 'CS F320', 'Z', '3.0', 'NC', 'DEL'), ...row(20, 106, 'BITS F421T', 'THESIS', '16.0', 'A', 'R')])
    expect(short(b)).toEqual([['1-1', 'HSS F234', 3, 'A'], ['1-1', 'BITS K101', 0.5, 'GD'], ['1-1', 'CS F320', 3, 'NC'], ['1-1', 'BITS F421T', 16, 'A']])
  })
  it('keeps what each tag says a course counts as', () => {
    const tags = ['CDC', 'DEL', 'HEL', 'HUEL', 'EL', 'OPEL', 'R', '']
    const s = readSheet(lay([...HEADS, ...tags.flatMap((t, i) => row(20, 70 + 12 * i, `CS F2${10 + i}`, 'X', '3.0', 'A', t))]))
    expect(s.courses.map((c) => c.counts)).toEqual(['core', 'del', 'hel', 'hel', 'open', 'open', undefined, undefined])
    // A course still being taken has a tag and no grade, and a repeat can have both tags.
    expect(readSheet(lay([...HEADS, ...row(20, 70, 'CS F320', 'X', '3.0', '', 'DEL'), ...row(20, 82, 'CS F321', 'X', '3.0', 'B', 'R DEL')])).courses).toMatchObject([{ grade: null, counts: 'del' }, { grade: 'B', counts: 'del' }])
    expect(readSheet(lay([...HEADS, ...row(20, 70, 'CS F320', 'X', '3.0', 'QQ', 'DEL')])).partial).toMatchObject([{ units: 3, counts: 'del' }])
  })
  it('numbers years and summers from the first year on the sheet', () => {
    const b = lay([[90, 50, 'FIRST SEMESTER 2023-2024'], ...row(20, 60, 'AA F101', 'X', '3', 'A'), [90, 80, 'SUMMER TERM 2024-2025'], ...row(20, 90, 'AA F102', 'X', '3', 'A'), [90, 110, 'SECOND SEMESTER 2025-2026'], ...row(20, 120, 'AA F103', 'X', '3', 'A')])
    expect(short(b).map((c) => c[0])).toEqual(['1-1', 'S2', '3-2'])
  })
  it('stops at pending courses', () => {
    expect(short(lay([...HEADS, ...row(20, 70, 'CS F111', 'X', '4', 'A'), [20, 90, 'Pending Courses'], ...row(20, 110, 'CS F407', 'AI', '3')]))).toHaveLength(1)
  })
  it('handles text broken into small pieces', () => {
    const b = lay([[60, 50, 'FIRST'], [95, 50, 'SEMESTER'], [140, 50, '2024-2025'], [20, 70, 'CS'], [32, 70, 'F111'], [70, 70, 'COMPUTER'], [120, 70.8, 'PROGRAMMING'], [220, 70, '4.0'], [245, 69.5, 'A-']])
    expect(short(b)).toEqual([['1-1', 'CS F111', 4, 'A-']])
  })
  it('lists what it could not read instead of guessing', () => {
    const s = readSheet(lay([...HEADS, ...row(20, 70, 'CS F111', 'X', '4', 'QQ')]))
    expect(s.courses).toEqual([])
    expect(s.unread).toHaveLength(1)
  })
})
