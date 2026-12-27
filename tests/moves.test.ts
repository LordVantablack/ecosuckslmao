import { expect, it } from 'vitest'
import { cleanItem, toItem } from '../src/core/account'
import { classesOn, nextClasses } from '../src/core/calendar'
import { home } from '../src/core/home'
import { classesWith, cleanMove, describe as about, fit, moveId, type OwnMove } from '../src/core/moves'
import { blockKey, week, type Offering, type Section, type Taken } from '../src/core/timetable'

// Monday is 15 March 2027. Databases is Tue, Thu and Fri at 9, Logic is Thu at 10.
const offering = (s: Section[]): Offering => ({ t: '', u: 3, m: null, c: null, s })
const dbs = (slots: Section[3] = [[1, 2], [3, 2], [4, 2]], room = 'C304'): Taken => ({ id: 'd', code: 'CS F212', offering: offering([['L', 1, '', slots, room]]), picks: {} })
const logic: Taken = { id: 'l', code: 'HSS F236', offering: offering([['L', 1, '', [[3, 3]], 'DLT8']]), picks: {} }
const blocks = week([dbs(), logic])
const thursday = blocks.find((b) => b.id === 'd' && b.day === 3)!
const make = (x: Partial<OwnMove> = {}): OwnMove => { const m = { ...about(thursday, blocks, '2-2'), date: '2027-03-18', toDate: '2027-03-18', toDay: 3, start: 14 * 60, place: 'C304', ...x }; return { ...m, id: moveId(m) } }
const weekly = (x: Partial<OwnMove> = {}) => make({ date: '', toDate: '', ...x })
const on = (date: string, moves: OwnMove[], from = blocks) => classesWith(date, from, fit(moves, from, '2-2')).map((b) => `${b.code} ${b.from + 7} ${b.room}${b.clash ? ' clash' : ''}`)

it('moves one class on one date and leaves the other weeks alone', () => {
  expect(on('2027-03-18', [make()])).toEqual(['HSS F236 10 DLT8', 'CS F212 14 C304'])
  expect(on('2027-03-25', [make()])).toEqual(['CS F212 9 C304', 'HSS F236 10 DLT8'])
  const friday = make({ toDate: '2027-03-19', toDay: 4, start: 870, place: 'D101' })
  expect(on('2027-03-18', [friday])).toEqual(['HSS F236 10 DLT8'])
  expect(on('2027-03-19', [friday])).toEqual(['CS F212 9 C304', 'CS F212 14.5 D101'])
})
it('moves every week, and one date wins over that', () => {
  const all = weekly({ toDay: 5, start: 600 })
  expect([on('2027-03-18', [all]), on('2027-03-20', [all]), on('2027-04-03', [all])]).toEqual([['HSS F236 10 DLT8'], ['CS F212 10 C304'], ['CS F212 10 C304']])
  const both = [all, make({ toDate: '2027-03-18', start: 540 })]
  expect([on('2027-03-18', both), on('2027-03-20', both), on('2027-03-27', both)]).toEqual([['CS F212 9 C304', 'HSS F236 10 DLT8'], [], ['CS F212 10 C304']])
})
it('marks a clash it causes, and clears one it solves', () => {
  expect(on('2027-03-18', [make({ start: 630 })])).toEqual(['HSS F236 10 DLT8 clash', 'CS F212 10.5 C304 clash'])
  const crowded = week([dbs([[3, 3]]), logic])
  const m = about(crowded.find((b) => b.id === 'd')!, crowded, '2-2')
  expect(on('2027-03-18', [], crowded)).toEqual(['CS F212 10 C304 clash', 'HSS F236 10 DLT8 clash'])
  expect(on('2027-03-18', [make({ ...m, start: 900 })], crowded)).toEqual(['HSS F236 10 DLT8', 'CS F212 15 C304'])
})
it('keeps two classes apart when one is moved on top of the other', () => {
  const keys = classesWith('2027-03-19', blocks, fit([make({ toDate: '2027-03-19', toDay: 4, start: 540 })], blocks, '2-2')).map(blockKey)
  expect(keys.length).toBe(2)
  expect(new Set(keys).size).toBe(2)
})
it('says when the timetable has changed since, and finds the class it moved', () => {
  const state = (taken: Taken) => fit([weekly()], week([taken]), '2-2').map((f) => [f.base.day, f.base.from, f.base.room, f.stale])
  expect(state(dbs())).toEqual([[3, 2, 'C304', false]])
  expect(state(dbs(undefined, 'C306'))).toEqual([[3, 2, 'C306', true]])
  expect(state(dbs([[1, 2], [3, 4], [4, 2]]))).toEqual([[3, 4, 'C304', true]])
  expect(state(dbs([[1, 2], [4, 2]]))).toEqual([]) // the class is gone, so there's nothing to move
  expect(fit([weekly()], blocks, '3-1')).toEqual([])
  expect(on('2027-03-18', [weekly()], week([dbs([[1, 2], [3, 4], [4, 2]])]))).toEqual(['CS F212 14 C304']) // theirs stays until they choose
})
it('follows days with no classes, and shows on Home and in the next classes for an eval', () => {
  const moves = fit([make({ toDate: '2027-03-17', toDay: 2, start: 675 })], blocks, '2-2')
  expect(classesOn('2027-03-17', { blocks, moves, off: () => 'fest' })).toEqual([])
  expect(classesOn('2027-03-17', { blocks, moves, off: () => null, until: '2027-03-16' })).toEqual([])
  const h = home({ date: '2027-03-17', time: '09:00' }, { blocks, moves, evals: [], hidden: () => null, until: '' })
  expect(h.lead).toMatchObject({ type: 'class', status: 'Starts in 2 hours 15 minutes', block: { room: 'C304', move: { place: 'C304' } } })
  expect(nextClasses('d', { blocks, moves, off: () => null }, { date: '2027-03-17', time: '11:20' }, 2).map((x) => x.date)).toEqual(['2027-03-19', '2027-03-23'])
})
it('refuses a move that can’t be right, and syncs only the fields it knows', () => {
  const { id, ...body } = make()
  expect(cleanMove({ ...body, grade: 'A' })).toEqual(body)
  for (const x of [{ start: 1430 }, { start: 9.5 }, { toDate: '2027-02-30' }, { toDay: 4 }, { date: '2027-03-17' }, { date: '' }, { to: 2 }, { sem: 'x' }, { rest: [[9, 9]] }, { place: 5 }]) expect(cleanMove({ ...body, ...x }), JSON.stringify(x)).toBeNull()
  expect(toItem('move', id, make())).toEqual({ kind: 'move', id, body })
  expect(cleanItem({ kind: 'move', id, body })).toEqual({ kind: 'move', id, body })
  expect(cleanItem({ kind: 'move', id, body: { ...body, grade: 'A' } })).toBeNull()
  expect(cleanItem({ kind: 'move', id: 'other', body })).toBeNull()
  expect(moveId({ ...make(), code: 'cs f212' })).toBe(id)
})
