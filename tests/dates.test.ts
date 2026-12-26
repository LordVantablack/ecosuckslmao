import { expect, it } from 'vitest'
import { addDays, addMonths, monthGrid, weekOf, weekday } from '../src/core/dates'
it('knows its days', () => {
  expect([weekday('2026-12-26'), weekday('2026-12-28'), addDays('2026-12-31', 1), addDays('2028-03-01', -1)]).toEqual([5, 0, '2027-01-01', '2028-02-29'])
  expect(weekOf('2026-12-27')[0]).toBe('2026-12-21')
})
it('moves by month without spilling over', () => expect([addMonths('2027-01-31', 1), addMonths('2026-12-15', 1), addMonths('2027-01-15', -1), addMonths('2027-03-31', -13)]).toEqual(['2027-02-28', '2027-01-15', '2026-12-15', '2026-02-28']))
it('builds whole weeks for every month of ten years', () => {
  for (let d = '2025-01-01'; d < '2035-01-01'; d = addMonths(d, 1)) {
    const g = monthGrid(d)
    expect(g.length % 7).toBe(0); expect(weekday(g[0]!)).toBe(0)
    expect(g.filter((x) => x.startsWith(d.slice(0, 7)))).toHaveLength(+addDays(addMonths(d, 1), -1).slice(8))
  }
})
