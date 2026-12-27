import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { hasLimit, loadOf, loadText, takenIn, tooMany } from '../src/core/load'
import { c } from './helpers'

const list = [c('2-1', 'CS F214', 20, null), c('2-1', 'CS F215', 3, null)]
describe('25 units a semester', () => {
  it('allows exactly 25 and stops at 26', () => {
    expect(tooMany(list, [...list, c('2-1', 'HSS F236', 2, null)], 'Symbolic Logic')).toBe('')
    expect(tooMany(list, [...list, c('2-1', 'HSS F236', 3, null)], 'Symbolic Logic')).toBe('Symbolic Logic would make it 26 units. BITS allows 25 a semester, so remove something first.')
  })
  it('lets a list that is already too long get shorter', () => {
    const long = [...list, c('2-1', 'EEE F211', 8, null)]
    expect(tooMany(long, long.slice(1), 'x')).toBe('')
    expect(tooMany(long, [...long.slice(0, 2), c('2-1', 'EEE F211', 4, null)], 'x')).toBe('')
  })
  it('leaves out dropped courses, credit hours and units nobody has set', () => {
    expect(loadOf(takenIn([...list, c('2-1', 'EEE F211', 4, 'W'), c('2-2', 'EEE F212', 4, null)], '2-1'))).toBe(23)
    expect(loadOf([{ code: 'CS U111', units: 12 }, { code: 'HSS F236', units: null }, { code: 'HSS F222', units: 3 }])).toBe(3)
    expect(loadText([{ code: 'CS U111', units: 12 }])).toBe('')
    expect(loadText(list)).toBe('23 of 25 units')
  })
  it('never limits a past semester', () => expect([hasLimit('1-2', '2-1'), hasLimit('2-1', '2-1'), hasLimit('2-2', '2-1')]).toEqual([false, true, true]))
})
