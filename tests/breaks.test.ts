import { expect, it } from 'vitest'
import { badDays, breakLabel, breaksOn, cleanDays, daysText } from '../src/core/breaks'

const mids = { id: 'm', version: 1, name: 'Midsems', first: '2027-03-05', last: '2027-03-10' }
const trip = { id: 't', name: 'Home', first: '2027-03-09', last: '2027-03-12' }
const names = (d: string, off: string[] = []) => breaksOn(d, [mids], [trip], off.map((id) => ({ id }))).map((b) => b.name)

it('covers the first and last day and nothing outside them', () => {
  expect(['2027-03-04', '2027-03-05', '2027-03-08', '2027-03-13'].map((d) => names(d).length)).toEqual([0, 1, 1, 0])
  expect(breaksOn('2027-03-05', [mids], [], [])).toEqual([{ id: 'm', name: 'Midsems', first: mids.first, last: mids.last, everyone: true }])
})
it('keeps classes hidden until every one covering the day is gone, naming the one for everyone first', () => {
  expect(names('2027-03-10')).toEqual(['Midsems', 'Home'])
  expect(names('2027-03-11')).toEqual(['Home'])
})
it('showing classes anyway turns off the one for everyone, not your own', () => {
  expect(names('2027-03-06', ['m'])).toEqual([])
  expect(names('2027-03-10', ['m', 't'])).toEqual(['Home'])
})
it('refuses dates that can’t be right', () => {
  expect(cleanDays({ name: ' Compres ', first: '2027-05-01', last: '2027-05-01', extra: 1 })).toEqual({ name: 'Compres', first: '2027-05-01', last: '2027-05-01' })
  for (const [first, last] of [['', ''], ['2027-02-30', '2027-03-01'], ['2027-03-02', '2027-03-01'], ['2027-03-01', '2028-03-01']] as const) {
    expect(badDays({ first, last })).not.toBe('')
    expect(cleanDays({ name: '', first, last })).toBeNull()
  }
})
it('says the days in words', () => {
  expect([['2027-04-05', '2027-04-05'], ['2027-04-05', '2027-04-10'], ['2027-03-28', '2027-04-02'], ['2026-12-28', '2027-01-02']].map(([first, last]) => daysText({ first: first!, last: last! })))
    .toEqual(['5 April', '5 to 10 April', '28 March to 2 April', '28 December 2026 to 2 January 2027'])
  expect([breakLabel(mids), breakLabel({ ...mids, name: '' }), breakLabel({ ...mids, name: '', everyone: false })]).toEqual(['Midsems, no classes', 'No classes', 'No classes, just you'])
})
