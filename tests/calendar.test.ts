import { expect, it } from 'vitest'
import { breaksOn } from '../src/core/breaks'
import { NEW_PREFS, cleanPrefs, datesIn, effectOf, fit, flip, fullName, heading, isOver, itemsOn, moved, nextClasses, opensAt, place, schedule, shownIn, step, strips, type Source } from '../src/core/calendar'
import { cleanEval, isPast, type Eval } from '../src/core/evals'
import type { Block } from '../src/core/timetable'

const cls = (day: number, from: number, to = from + 1): Block => ({ id: `c${from}`, code: 'CS F211', kind: 'L', section: 1, day, from, to, room: 'C302', teacher: '', clash: false })
const ev = (id: string, date: string, start = '', end = '', kind: Eval['kind'] = 'Quiz'): Eval => ({ id, kind, code: '', title: id, date, start, end, place: '', note: '', link: '', seatLink: '', alerts: [] })
const MON = '2027-03-15'
const mids = { id: 'm', version: 1, name: 'Midsems', first: '2027-03-16', last: '2027-03-18' }
const src = (more: Partial<Source> = {}): Source => ({ blocks: [cls(0, 3), cls(0, 10), cls(1, 2), cls(4, 3)], evals: [], shown: NEW_PREFS.shown, off: () => null, ...more })
const off = (d: string) => breaksOn(d, [mids], [], [])[0] ?? null

it('puts a day in order, with anything that has no time first', () => {
  const s = src({ evals: [ev('q', MON, '16:00'), ev('any', MON), ev('r', MON, '09:30', '', 'Reminder'), ev('other', '2027-03-16')] })
  expect(itemsOn(MON, s).map((i) => [i.type, i.from, i.to])).toEqual([['eval', null, 60], ['reminder', 570, 630], ['class', 600, 650], ['eval', 960, 1020], ['class', 1020, 1070]])
  expect(itemsOn(MON, { ...s, shown: { class: false, eval: true, reminder: false } }).map((i) => i.id)).toEqual(['any', 'q'])
})
it('hides classes on days with none, and keeps evals and reminders', () => {
  const s = src({ off, evals: [ev('exam', '2027-03-16', '09:00', '10:30', 'Midsem'), ev('r', '2027-03-16', '', '', 'Reminder')] })
  expect(itemsOn('2027-03-16', s).map((i) => i.id)).toEqual(['r', 'exam'])
  expect(itemsOn('2027-03-19', s)).toHaveLength(1)
  const week = datesIn('week', '2027-03-16', () => false)
  expect(strips(week, off)).toEqual([{ b: off('2027-03-16'), from: 1, to: 3 }])
  expect(strips(datesIn('three', '2027-03-18', () => false), off)[0]).toMatchObject({ from: 0, to: 0 })
})
it('puts things at the same time side by side, and only those', () => {
  const s = src({ blocks: [], evals: [ev('a', MON, '09:00', '11:00'), ev('b', MON, '09:30', '10:00'), ev('c', MON, '10:00', '12:00'), ev('d', MON, '12:00', '13:00')] })
  expect(place(itemsOn(MON, s)).map((p) => [p.item.id, p.column, p.columns])).toEqual([['a', 0, 2], ['b', 1, 2], ['c', 1, 2], ['d', 0, 1]])
})
it('keeps something due at 11:59 PM tall enough to tap and inside the day', () => {
  const [p] = place(itemsOn(MON, src({ blocks: [], evals: [ev('due', MON, '23:59')] })))
  expect([p!.top, p!.height]).toEqual([1410, 30])
})
it('nothing placed ever overlaps', () => {
  const evals = Array.from({ length: 60 }, (_, i) => ev(`e${i}`, MON, `${String((i * 7) % 24).padStart(2, '0')}:${String((i * 13) % 60).padStart(2, '0')}`))
  const all = place(itemsOn(MON, src({ evals })))
  expect(all).toHaveLength(62)
  for (const a of all) for (const b of all) if (a !== b && a.top < b.top + b.height && b.top < a.top + a.height) { expect(a.column).not.toBe(b.column); expect(a.columns).toBe(b.columns) }
})
it('shows Sunday in the week only when it has something', () => {
  expect(datesIn('week', '2027-03-17', () => false)).toHaveLength(6)
  expect(datesIn('week', '2027-03-17', (d) => d === '2027-03-21').at(-1)).toBe('2027-03-21')
  expect(datesIn('week', '2027-03-21', () => false)).toContain('2027-03-21')
})
it('swipes by what is on screen', () => {
  expect([step('day', MON, 1), step('three', MON, -1), step('week', MON, 1), step('month', '2027-01-31', 1)]).toEqual(['2027-03-16', '2027-03-12', '2027-03-22', '2027-02-01'])
})
it('opens around now today, or at the first thing on other days', () => {
  const now = { date: MON, time: '14:48' }
  expect(opensAt([MON], [itemsOn(MON, src())], now)).toBe(14 * 60)
  expect(opensAt(['2027-03-16'], [itemsOn('2027-03-16', src())], now)).toBe(9 * 60)
  expect(opensAt(['2027-03-20'], [[]], now)).toBe(8 * 60)
})
it('the schedule skips empty days and names days off once, where they begin', () => {
  const l = schedule(MON, '2027-03-20', src({ off, evals: [ev('exam', '2027-03-17', '09:00')] }))
  expect(l.map((d) => [d.date.slice(8), d.b?.name ?? '', d.items.length])).toEqual([['15', '', 2], ['16', 'Midsems', 0], ['17', '', 1], ['19', '', 1]])
})
it('remembers the view, and Month’s switches apart from the rest', () => {
  const p = flip({ ...NEW_PREFS, view: 'month' }, 'class')
  expect(shownIn(p).class).toBe(true)
  expect(flip({ ...p, view: 'week' }, 'class')).toMatchObject({ shown: { class: false }, month: { class: true } })
  expect(cleanPrefs(JSON.parse(JSON.stringify(p)))).toEqual(p)
  for (const bad of [undefined, null, { view: 'toString' }, { shown: { class: 'no' } }]) expect(cleanPrefs(bad)).toEqual(NEW_PREFS)
})
it('knows what is over', () => {
  const [a, b] = itemsOn(MON, src())
  const now = { date: MON, time: '10:50' }
  expect([isOver(a!, MON, now), isOver(b!, MON, now), isOver(b!, '2027-03-14', now)]).toEqual([true, false, true])
  const done = cleanEval({ ...ev('r', '2027-03-20', '', '', 'Reminder'), done: true })!
  expect([isPast(done, now), cleanEval({ ...ev('q', MON), done: true })!.done]).toEqual([true, undefined])
})
it('names the days, with the year only when it isn’t this one', () => {
  expect([heading('week', MON, MON), heading('day', MON, MON), heading('month', '2028-01-01', MON)]).toEqual(['March', 'Monday, 15 March', 'January 2028'])
})
it('offers a course’s next classes, skipping ones already started and days off', () => {
  const blocks = [cls(0, 3), cls(1, 3), cls(4, 3)].map((b) => ({ ...b, id: 'x' }))
  const next = (time: string) => nextClasses('x', { blocks: [...blocks, cls(2, 3)], off }, { date: MON, time }, 3).map((c) => c.date.slice(8))
  expect(next('09:00')).toEqual(['15', '19', '22'])
  expect(next('10:00')).toEqual(['19', '22', '23'])
  expect(nextClasses('none', { blocks, off }, { date: MON, time: '09:00' })).toEqual([])
})
it('says what hiding classes would do', () => {
  const s = src({ off, evals: [ev('lab', '2027-03-19')] })
  expect(effectOf(MON, '2027-03-19', s)).toMatchObject({ classes: 3, evals: [{ id: 'lab' }], back: '2027-03-22' })
  expect(effectOf(MON, MON, s).back).toBe('2027-03-19')
  expect(effectOf(MON, MON, { ...s, blocks: [] })).toMatchObject({ classes: 0, back: null })
})
it('has no classes after the timetable ends', () => {
  expect([MON, '2027-03-22'].map((d) => itemsOn(d, src({ until: '2027-03-19' })).length)).toEqual([2, 0])
})
it('names evals the way people say them', () => {
  const name = (title: string, kind: Eval['kind'] = 'Quiz') => fullName({ code: 'CS F212', title, kind }, 'Databases')
  expect([name('Quiz 2'), name(''), name('', 'Lab'), name('SQL test'), fullName({ code: '', title: 'Pack', kind: 'Reminder' }, '')]).toEqual(['Databases quiz 2', 'Databases quiz', 'Databases lab test', 'Databases SQL test', 'Pack'])
})
it('fits what it can in a month cell and leaves room to say how many more', () => {
  expect([fit([20, 20], 44, 14, 2), fit([20, 20, 20], 44, 14, 2), fit([20, 20], 43, 14, 2), fit([], 40, 14, 2), fit([50], 40, 14, 2)]).toEqual([2, 1, 1, 0, 0])
})
it('says what moved', () => {
  const e = { ...ev('q', MON, '16:00'), place: 'D102' }
  const was = { date: MON, start: '16:00', end: '', place: 'D104' }
  expect([moved(e), moved({ ...e, was }), moved({ ...e, was: { ...was, place: 'D102', start: '15:00' } }), moved({ ...e, was: { ...was, date: '2027-03-14' } })]).toEqual([null, 'Room changed', 'Time changed', 'Time and room changed'])
})
