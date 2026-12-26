import { expect, it } from 'vitest'
import type { Eval } from '../src/core/evals'
import { evalGroups, examsOf, fileGroups, findEvals, findProfessors, nextEvals, professors, slotText, teaches, type People } from '../src/core/materials'
import type { Resource } from '../src/core/resources'
import type { Timetable } from '../src/core/timetable'
import people from '../src/data/professors.json'
import data from '../src/data/timetable.json'

const t = data as unknown as Timetable
const all = professors(t, people as People)
const now = { date: '2027-03-15', time: '12:00' } // a Monday
const ev = (code: string, date: string, x: Partial<Eval> = {}): Eval => ({ id: code + date, kind: 'Quiz', code, title: '', date, start: '', end: '', place: '', note: '', link: '', seatLink: '', alerts: [], ...x })
const file = (id: string, courses: string[], year = 2025): Resource => ({ id, version: 1, courses, kind: 'notes', exam: '', year, sem: 1, title: id, at: 0 })

it('lists each professor once, with a class shared by two codes shown once', () => {
  const swaroop = all.find((p) => p.name === 'Swaroop Joshi')!
  expect(swaroop).toMatchObject({ mail: 'swaroopj@goa.bits-pilani.ac.in', room: 'D-161' })
  expect(swaroop.classes[0]!.codes.sort()).toEqual(['CSF213', 'MACF212'])
  expect(new Set(all.map((p) => p.name)).size).toBe(all.length)
  expect(all.some((p) => p.name === 'Gautam G Bacher')).toBe(false)
  // Nobody is left out, and nobody is listed who doesn't teach.
  const taught = new Set(Object.values(t.courses).flatMap((c) => c.s.map((s) => s[2])).filter(Boolean))
  expect(all.length).toBe(taught.size - Object.keys(people.same).length)
  expect(Object.keys(people.people).filter((n) => !taught.has(n))).toEqual([])
})
it('keeps only a BITS mail name and a room for each professor', () => {
  for (const [n, p] of Object.entries(people.people as People['people'])) {
    expect(Object.keys(p).every((k) => ['page', 'mail', 'room'].includes(k)), n).toBe(true)
    expect(p.mail, n).toMatch(/^[a-z][a-z.\d_-]*$/i)
    if (p.room) expect(p.room, n).toMatch(/^([A-F]|CC)-\d{3}(\/\d+)?$|^[A-F] EX-\d$|^NAB \d{3}\/\d+$/)
  }
})
it('finds professors by name first, then by what they teach', () => {
  expect(findProfessors(all, 'swaroop')[0]!.name).toBe('Swaroop Joshi')
  expect(findProfessors(all, 'joshi sw')[0]!.name).toBe('Swaroop Joshi')
  const oop = findProfessors(all, 'cs f213')
  expect(oop.length).toBeGreaterThan(0)
  expect(oop.every((p) => p.classes.some((c) => c.codes.includes('CSF213')))).toBe(true)
  expect(findProfessors(all, 'object oriented').map((p) => p.name)).toContain('Swaroop Joshi')
  expect(findProfessors(all, 'zzzz')).toEqual([])
  expect(findProfessors(all, '', (c) => c === 'CSF213').length).toBe(oop.length)
  expect(teaches(all.find((p) => p.name === 'Swaroop Joshi')!)).toContain('Object Oriented Programming')
})
it('writes class times the way people say them', () => {
  expect(slotText([[0, 10], [1, 5], [3, 5]])).toBe('Monday 5 PM, Tuesday and Thursday 12 PM')
  expect(slotText([[4, 7], [4, 8]])).toBe('Friday 2 PM to 4 PM')
  expect(slotText([[0, 1], [2, 1], [4, 1]])).toBe('Monday, Wednesday and Friday 8 AM')
  expect(slotText([[1, 2], [1, 9]])).toBe('Tuesday 9 AM and 4 PM')
  expect(slotText([])).toBe('')
})
it('puts the course with the next eval first, and leaves out past ones', () => {
  const evals = [ev('CS F211', '2027-03-10'), ev('CS F211', '2027-04-20'), ev('CS F212', '2027-03-16'), ev('', '2027-03-15', { kind: 'Reminder' })]
  const files = [file('a', ['CSF211']), file('b', ['CSF212', 'CSF211']), file('c', ['MATHF211'])]
  const g = fileGroups(files, ['CS F211', 'MATH F211', 'CS F212', 'CS F241'], evals, {}, () => '', now)
  expect(g.map((x) => [x.course, x.files.map((f) => f.id).sort().join('')])).toEqual([['CSF212', 'b'], ['CSF211', 'ab'], ['MATHF211', 'c']])
  expect(g[0]!.next!.date).toBe('2027-03-16')
  expect(nextEvals(evals, now).get('CSF211')!.date).toBe('2027-04-20')
  expect(fileGroups(files, ['CS F211'], evals, { q: 'b' }, () => '', now)[0]!.files).toHaveLength(1)
})
it('groups evals by week, soonest first, with no times last', () => {
  const l = [ev('A', '2027-05-03'), ev('B', '2027-03-21'), ev('C', '2027-03-22'), ev('D', '2027-03-15', { start: '16:00' }), ev('E', '2027-03-15', { start: '09:00', end: '10:00' }), ev('F', '2027-03-21', { start: '09:00' })]
  expect(evalGroups(l, now).map((g) => [g.name, g.evals.map((e) => e.code).join('')])).toEqual([['Today', 'D'], ['This week', 'FB'], ['Next week', 'C'], ['Later', 'A']])
})
it('shows a timetable exam for any course, but only once if someone posted it', () => {
  const [code, o] = Object.entries(t.courses).find(([, c]) => c.m)!
  const key = code.replace(' ', '')
  const only = (k: string) => k === key
  const plain = examsOf(t, [], only)
  expect(plain[0]).toMatchObject({ kind: 'Midsem', code, date: o.m![0], official: true })
  const posted = examsOf(t, [ev(code, o.m![0], { exam: plain[0]!.exam, place: 'LT1' })], only)
  expect(posted).toHaveLength(plain.length)
  expect(posted[0]!.place).toBe('LT1')
  expect(findEvals(plain, o.t.toLowerCase(), '', () => o.t)).toHaveLength(plain.length)
  expect(findEvals(plain, '', 'Quiz', () => '')).toEqual([])
})
