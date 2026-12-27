import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { allEvals, calendarFile, cleanEval, dateNote, googleLink, isPast, isSame, safeUrl, whenText, type Eval } from '../src/core/evals'
import { makeBackup, readBackup, readEvals } from '../src/data/backup'
import { CgDb } from '../src/data/db'
import { c } from './helpers'

const e = (x: Partial<Eval> = {}): Eval => ({ id: 'a', kind: 'Quiz', code: 'CS F213', title: '', date: '2027-02-14', start: '16:00', end: '', place: '', note: '', link: '', seatLink: '', alerts: [1440, 60], ...x })
const now = { date: '2027-02-14', time: '15:00' }

describe('when', () => {
  it('counts calendar days', () => {
    expect(['2027-02-13', '2027-02-14', '2027-02-15', '2027-03-01'].map((date) => whenText(e({ date }), now))).toEqual(['Yesterday', 'Today', 'Tomorrow', '15 days'])
  })
  it('is past only once it has ended', () => {
    expect(isPast(e(), now)).toBe(false)
    expect(isPast(e({ start: '14:00', end: '15:30' }), now)).toBe(false)
    expect(isPast(e({ start: '14:00' }), now)).toBe(true)
    expect(isPast(e({ start: '' }), now)).toBe(false)
  })
})
describe('adding one', () => {
  it('knows when it is there already', () => {
    const same = (x: Partial<Eval>, y: Partial<Eval> = {}) => isSame(e(x), e(y))
    expect([same({}), same({ start: '' }), same({ code: 'CSF213' }), same({}, { title: 'Quiz 2' }), same({ title: 'quiz 2 ' }, { title: 'Quiz 2' }), same({ title: 'Quiz' })]).toEqual(Array(6).fill(true))
    expect([same({ start: '17:00' }), same({ date: '2027-02-15' }), same({ code: 'CS F214' }), same({ kind: 'Lab' }), same({ title: 'Quiz 3' }, { title: 'Quiz 2' }), same({ title: 'Quiz 3' }), same({ code: '' }, { code: '' })]).toEqual(Array(7).fill(false))
    expect(isSame(e({ kind: 'Compre', start: '10:00' }), e({ kind: 'Compre', start: '14:00' }))).toBe(true)
  })
  it('questions a date that has passed or is outside the semester', () => {
    const note = (d: string, until?: string) => dateNote(d, '2027-02-14', until)
    expect([note('2020-02-14'), note('2027-05-20', '2027-05-14'), note('2028-02-14')]).toEqual(['That date has already passed.', 'That’s after this semester’s last exam, on 14 May.', 'That’s more than six months away. Check the year.'])
    expect([note(''), note('0202-02-14'), note('2027-02-14'), note('2027-05-14', '2027-05-14')]).toEqual(['', '', '', ''])
  })
})
it('your details replace the timetable row instead of doubling it', () => {
  const taken = [{ id: '1', code: 'CS F213', picks: {}, offering: { t: '', u: 4, s: [], m: ['2027-02-14', '09:00', '10:30'] as any, c: null } }]
  const [official] = allEvals([], taken)
  expect(official).toMatchObject({ kind: 'Midsem', official: true })
  expect(allEvals([e({ kind: 'Midsem', exam: official!.exam, place: 'LT1' })], taken)).toHaveLength(1)
})
describe('links', () => {
  it('accepts web links, with or without https', () => expect([safeUrl('https://a.com/x'), safeUrl('drive.google.com/abc'), safeUrl(' ')]).toEqual(['https://a.com/x', 'https://drive.google.com/abc', '']))
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc', 'hello there', 'JaVaScRiPt:alert(1)']) it(`refuses ${bad}`, () => expect(safeUrl(bad)).toBeNull())
})
describe('checking saved evals', () => {
  it('keeps a good one as it is', () => expect(cleanEval(e({ place: 'LT1', note: 'Ch 1' }))).toEqual(e({ place: 'LT1', note: 'Ch 1' })))
  for (const [n, x] of Object.entries({ 'a day that does not exist': { date: '2027-02-30' }, 'a bad time': { start: '25:00' }, 'an unknown type': { kind: 'Party' as any }, 'a script link': { link: 'javascript:x' } })) it(`refuses ${n}`, () => expect(cleanEval(e(x))).toBeNull())
})
describe('calendar file', () => {
  const out = calendarFile([e({ note: 'Ch 1, 2; and 3\nBring a calculator', place: 'DLT7' })])
  it('converts India time', () => { expect(out).toContain('DTSTART:20270214T103000Z'); expect(out).toContain('DTEND:20270214T113000Z') })
  it('escapes text and sets alerts', () => { expect(out).toContain('DESCRIPTION:Ch 1\\, 2\\; and 3\\nBring a calculator'); expect(out).toContain('TRIGGER:-PT1440M'); expect(out).toContain('TRIGGER:-PT60M') })
  it('keeps lines short', () => { for (const l of calendarFile([e({ note: 'π∑ long '.repeat(80) })]).split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75) })
  it('handles no time as all day, across a month end', () => expect(calendarFile([e({ start: '', date: '2027-02-28' })])).toContain('DTEND;VALUE=DATE:20270301'))
  it('makes a Google link', () => expect(googleLink(e())).toContain('dates=20270214T103000Z%2F20270214T113000Z'))
})
it('backups carry evals, and old backups still work', () => {
  const l = [c('1-1', 'X', 3, 'A')]
  expect(readEvals(makeBackup(l, [e()]))).toEqual([e()])
  const old = JSON.stringify({ app: 'cg', version: 1, courses: l })
  expect([readBackup(old), readEvals(old)]).toEqual([l, []])
})
it('updating the app keeps grades saved by the first version', async () => {
  const v1 = new Dexie('old'); v1.version(1).stores({ courses: 'id, sem', settings: 'key' })
  const l = [c('1-1', 'X', 3, 'A')]
  await v1.table('courses').bulkPut(l); v1.close()
  const v2 = new CgDb('old')
  expect(await v2.courses.toArray()).toEqual(l)
  expect(await v2.evals.count()).toBe(0)
})
