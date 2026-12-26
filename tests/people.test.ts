import { expect, it } from 'vitest'
import { byDay, teams, titleOf } from '../src/core/people'
import type { HeldRole, LogEntry } from '../src/core/roles'
import { aboutBackup, makeBackup, readBackup } from '../src/data/backup'
import { c } from './helpers'

it('lists every branch with who holds each role, and which are empty', () => {
  const list: HeldRole[] = [{ role: 'president', value: 'CS' }, { role: 'rep1', value: 'CS' }, { role: 'course', value: 'MATHF211' }]
  const all = teams(list)
  expect(all).toHaveLength(15)
  expect(all.find((t) => t.value === 'CS')).toEqual({ value: 'CS', name: 'Computer Science', seats: { president: list[0], rep2: null, rep1: list[1] } })
  expect(all.filter((t) => !t.seats.president)).toHaveLength(14)
  expect(teams(list, ['CS']).map((t) => t.value)).toEqual(['CS'])
})
it('names a role, but never the ones a president is only covering', () => {
  expect(titleOf({ admin: false, roles: [{ role: 'president', value: 'CS' }, { role: 'rep2', value: 'CS', cover: true }] })).toBe('Computer Science president')
  expect([titleOf({ admin: true, roles: [] }), titleOf({ admin: false, roles: [] })]).toEqual(['Owner', ''])
})
it('puts log entries under their day', () => {
  const at = (d: number, h: number, y = 2027) => ({ at: +new Date(y, 2, d, h) }) as LogEntry
  const days = byDay([at(14, 10), at(14, 0), at(13, 23), at(3, 9), at(3, 9, 2026)], new Date(2027, 2, 14, 11))
  expect(days.map((d) => d.entries.length)).toEqual([2, 1, 1, 1])
  expect(days.map((d) => d.day).slice(0, 2)).toEqual(['Today', 'Yesterday'])
  expect([days[2]!.day, days[3]!.day].map((d) => d.includes('2026'))).toEqual([false, true])
})
it('says what a grades file holds before it’s opened', () => {
  const text = makeBackup([c('1-1', 'CS F111', 4, 'A'), c('1-1', 'MATH F111', 3, 'B')], [], new Date(5000))
  expect(aboutBackup(text, readBackup(text))).toEqual({ savedAt: new Date(5000), courses: 2, marks: 0 })
  expect(aboutBackup('{"app":"cg"}', []).savedAt).toBeNull()
})
