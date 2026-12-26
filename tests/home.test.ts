import { describe, expect, it } from 'vitest'
import type { Eval } from '../src/core/evals'
import { className, dayName, evalName, home, isOut, stage, termName, waiting } from '../src/core/home'
import { choices, clashAt, clashOf, filled, open, slotsText, toggle } from '../src/core/sections'
import { week, type Offering, type Section, type Taken } from '../src/core/timetable'

const course = (code: string, s: Section[], picks = {}): Taken => ({ id: code, code, picks, offering: { t: code, u: 3, m: null, c: null, s } })
// Monday 15 March 2027: DS at 10, MP at 11, ECO at 12, DB lab 2 to 4, MA at 5
const taken = [
  course('DS', [['L', 1, '', [[0, 3], [2, 3]], 'C302']]), course('MP', [['L', 1, '', [[0, 4]], 'C305']]), course('ECO', [['L', 1, '', [[0, 5]], 'DLT7']]),
  course('DB', [['P', 1, '', [[0, 7], [0, 8]], 'D101'], ['L', 1, '', [[1, 2]], 'C304']]), course('MA', [['L', 1, '', [[0, 10]], 'LT2']]),
]
const blocks = week(taken)
const ev = (id: string, date: string, start = '', end = '', kind: Eval['kind'] = 'Quiz'): Eval => ({ id, kind, code: 'DS', title: '', date, start, end, place: '', note: '', link: '', seatLink: '', alerts: [] })
const MON = '2027-03-15', TUE = '2027-03-16'
const at = (time: string, date = MON, evals: Eval[] = [], more: Partial<Parameters<typeof home<string>>[1]> = {}) => home<string>({ date, time }, { blocks, evals, hidden: () => null, until: '', ...more })
const rows = (h: ReturnType<typeof at>) => h.rows.map((r) => (r.type === 'class' ? r.block.code : r.type === 'clash' ? r.blocks.map((b) => b.code).join('+') : `free ${r.from}-${r.to}`))
const lead = (h: ReturnType<typeof at>) => h.lead && [h.lead.type === 'class' ? h.lead.block.code : h.lead.e.id, h.lead.status]

describe('Home on a day with classes', () => {
  it('leads with the next class and lists the rest', () => {
    const h = at('09:48')
    expect(lead(h)).toEqual(['DS', 'Starts in 12 minutes'])
    expect([h.title, h.done.length, h.aside]).toEqual(['Later today', 0, ''])
    expect(rows(h)).toEqual(['MP', 'ECO', 'free 6-7', 'DB', 'free 9-10', 'MA'])
  })
  it('shows how far along a class is', () => {
    const h = at('11:25')
    expect(lead(h)).toEqual(['MP', 'On now, 25 minutes left'])
    expect(h.lead).toMatchObject({ over: 0.5 })
    expect(h.done.map((b) => b.code)).toEqual(['DS'])
  })
  it('moves on the minute a class ends', () => {
    expect(lead(at('10:49'))).toEqual(['DS', 'On now, 1 minute left'])
    expect(lead(at('10:50'))).toEqual(['MP', 'Starts in 10 minutes'])
    expect(lead(at('10:00'))).toEqual(['DS', 'On now, 50 minutes left'])
  })
  it('only counts down when it is close', () => {
    expect(lead(at('06:00'))).toEqual(['DS', 'Next class, today'])
    expect(lead(at('07:30'))).toEqual(['DS', 'Starts in 2 hours 30 minutes'])
    expect(lead(at('08:59'))).toEqual(['DS', 'Starts in 1 hour 1 minute'])
  })
  it('groups classes that clash, with the leading one', () => {
    const b = week([...taken, course('LO', [['L', 1, '', [[0, 5]], 'DLT8']])])
    expect(rows(at('10:55', MON, [], { blocks: b }))).toEqual(['ECO+LO', 'free 6-7', 'DB', 'free 9-10', 'MA'])
    expect(rows(at('11:55', MON, [], { blocks: b }))[0]).toBe('ECO+LO')
  })
  it('does not call an hour free while a class still has no section, or before the first class listed', () => {
    expect(rows(at('09:48', MON, [], { open: true }))).toEqual(['MP', 'ECO', 'DB', 'MA'])
    const b = blocks.filter((x) => x.code !== 'MP' && x.code !== 'ECO')
    expect(rows(at('09:48', MON, [], { blocks: b }))).toEqual(['DB', 'free 9-10', 'MA'])
  })
  it('does not call an hour free when there is an eval in it', () => {
    expect(rows(at('09:48', MON, [ev('q', MON, '13:00', '14:00')]))).toEqual(['MP', 'ECO', 'DB', 'free 9-10', 'MA'])
    expect(rows(at('09:48', MON, [ev('q', MON, '16:30', '17:00')]))).toEqual(['MP', 'ECO', 'free 6-7', 'DB', 'MA'])
  })
})

describe('Home and evals', () => {
  it('leads with a quiz held in a class', () => expect(lead(at('11:00', MON, [ev('q', MON, '11:00', '11:50')]))).toEqual(['q', 'On now, 50 minutes left']))
  it('waits its turn behind an earlier class', () => {
    const h = at('09:48', MON, [ev('q', MON, '16:00')])
    expect([lead(h)![0], h.coming[0]!.id]).toEqual(['DS', 'q'])
    expect(lead(at('15:55', MON, [ev('q', MON, '16:00')]))).toEqual(['q', 'Starts in 5 minutes'])
  })
  it('leads with tomorrow’s eval once classes are over, over tomorrow’s classes', () => {
    const h = at('18:00', MON, [ev('q', TUE, '16:00')])
    expect(lead(h)).toEqual(['q', 'Tomorrow'])
    expect([h.title, h.aside, h.done.length, rows(h), h.coming]).toEqual(['Tomorrow’s classes', 'Classes over', 5, ['DB'], []])
  })
  it('leads with the next class when the eval is after it', () => {
    const h = at('18:00', '2027-03-14', [ev('q', TUE, '16:00')])
    expect(lead(h)).toEqual(['DS', 'Next class, tomorrow'])
    expect([h.title, h.aside, h.coming.length]).toEqual(['Also tomorrow', 'No classes today', 1])
  })
  it('never leads with a reminder, and leaves out what has passed', () => {
    const h = at('18:00', MON, [ev('old', MON, '08:00', '09:00'), ev('r', MON, '', '', 'Reminder')])
    expect(lead(h)![0]).toBe('DB')
    expect(h.coming.map((e) => e.id)).toEqual(['r'])
  })
  it('shows an eval with no time on its day, once classes are over', () => {
    expect(lead(at('09:00', MON, [ev('q', MON)]))![0]).toBe('DS')
    expect(lead(at('18:00', MON, [ev('q', MON)]))).toEqual(['q', 'Today'])
  })
  it('says nothing leads when there is nothing', () => expect(at('09:00', MON, [], { blocks: [] })).toMatchObject({ lead: null, title: '', rows: [], aside: '', coming: [] }))
  it('can keep a far-off eval from leading', () => expect(at('09:00', MON, [ev('q', '2027-03-30')], { blocks: [], within: 7 })).toMatchObject({ lead: null, coming: [{ id: 'q' }] }))
  it('works with evals and no classes at all', () => expect(lead(at('09:00', MON, [ev('q', '2027-03-19', '16:00')], { blocks: [] }))).toEqual(['q', 'In 4 days']))
})

describe('Home on days with no classes', () => {
  const hidden = (d: string) => (d >= '2027-04-05' && d <= '2027-04-10' ? 'Midsems' : null)
  it('leads with that day’s exam, then the next one', () => {
    const exams = [ev('a', '2027-04-05', '09:30', '11:00', 'Midsem'), ev('b', '2027-04-09', '09:30', '11:00', 'Midsem')]
    const h = at('08:00', '2027-04-05', exams, { hidden })
    expect(lead(h)).toEqual(['a', 'Starts in 1 hour 30 minutes'])
    expect(h).toMatchObject({ hidden: 'Midsems', rows: [], done: [], aside: '' })
    expect(lead(at('12:00', '2027-04-05', exams, { hidden }))).toEqual(['b', 'In 4 days'])
  })
  it('skips hidden days to find the next class', () => {
    const h = at('12:00', '2027-04-05', [ev('q', '2027-04-20')], { hidden })
    expect(lead(h)).toEqual(['DS', 'Next class, 12 April'])
    expect(h.title).toBe('Also 12 April')
  })
  it('doesn’t count hidden classes as over', () => expect(at('20:00', '2027-04-05', [], { hidden }).done).toEqual([]))
  it('stops at the end of the timetable', () => expect(at('18:00', MON, [], { until: MON }).lead).toBeNull())
})

it('names days so they can’t be misread', () => {
  expect(['2027-03-15', '2027-03-16', '2027-03-21', '2027-03-22'].map((d) => dayName(d, MON))).toEqual(['Today', 'Tomorrow', 'Sunday', '22 March'])
})

describe('before there are classes', () => {
  it('knows whether the timetable is for this semester', () => {
    const first = '2026-27, first semester', second = '2026-27, second semester'
    expect(isOut(first, '2026-12-14', '2-1', '2026-09-01')).toBe(true)
    expect(isOut(first, '2026-12-14', '2-1', '2026-12-15')).toBe(false)
    expect(isOut(first, '2026-12-14', '2-2', '2026-12-10')).toBe(false)
    expect(isOut(second, '2027-05-20', '2-2', '2026-12-28')).toBe(true)
    expect(isOut(second, '2027-05-20', '2-2', '2027-01-04')).toBe(true)
    expect(isOut(first, '', '3-1', '2027-08-04')).toBe(false)
    expect(isOut('', '', '2-1', MON)).toBe(false)
  })
  const two: Section[] = [['L', 1, '', [[0, 2]], ''], ['L', 2, '', [[1, 2]], '']]
  it('asks for sections once', () => {
    expect(stage(false, [course('A', two)], false)).toBe('none')
    expect(stage(true, [course('A', two)], false)).toBe('ask')
    expect(stage(true, [course('A', two)], true)).toBe('ready')
    expect(stage(true, [course('A', two, { L: 1 }), course('B', two)], false)).toBe('ready')
    expect(stage(true, [course('A', [two[0]!])], false)).toBe('ready')
    expect(waiting([course('A', two, { L: 1 }), course('B', two)])).toEqual([{ id: 'B', code: 'B', kind: 'L' }])
  })
})

describe('Set up timetable', () => {
  const lab: Section[] = [['P', 1, '', [[0, 7], [0, 8]], ''], ['P', 2, '', [[2, 7], [2, 8]], '']]
  const one: Section = ['L', 1, '', [[1, 2]], '']
  const a = course('A', [one, ...lab]), b = course('B', [['L', 1, '', [[0, 8]], '']])
  it('only offers what has a choice', () => {
    expect(choices([a, b]).map((c) => c.code + c.kind)).toEqual(['AP'])
    expect(filled([a, b])).toEqual([{ id: 'A', code: 'A', kinds: ['L'], whole: false }, { id: 'B', code: 'B', kinds: ['L'], whole: true }])
    expect(open([a, b])).toBe(1)
  })
  it('names the class it clashes with', () => {
    const c = clashOf([a, b], 'A', lab[0]!)
    expect(c).toMatchObject({ code: 'B', kind: 'L' })
    expect(clashAt(c!)).toBe('Mon at 3 PM')
    expect(clashOf([a, b], 'A', lab[1]!)).toBeNull()
    expect(clashOf([{ ...a, picks: { P: 2 } }], 'A', lab[1]!)).toBeNull()
  })
  it('writes times the way people say them', () => {
    expect(slotsText([[4, 3], [0, 3], [2, 3]] as Offering['s'][0][3])).toBe('Mon, Wed, Fri, 10 AM')
    expect(slotsText([[0, 7], [0, 8]])).toBe('Mon, 2 PM to 4 PM')
    expect(slotsText([[0, 4], [0, 5]])).toBe('Mon, 11 AM to 1 PM')
    expect(slotsText([[0, 3], [3, 7], [3, 8]])).toBe('Mon, 10 AM; Thu, 2 PM to 4 PM')
    expect(slotsText([[0, 1], [0, 5]])).toBe('Mon, 8 AM and 12 PM')
    expect(slotsText([])).toBe('Time not listed')
  })
  it('clears a pick when it is tapped again', () => {
    expect(toggle({ L: 1 }, 'P', 2)).toEqual({ L: 1, P: 2 })
    expect(toggle({ L: 1, P: 2 }, 'P', 2)).toEqual({ L: 1 })
  })
})

it('names classes, evals and the semester to wait for', () => {
  expect([className('Databases', 'L'), className('Databases', 'T'), className('Databases', 'P'), className('Physics Laboratory', 'P')]).toEqual(['Databases', 'Databases tutorial', 'Databases lab', 'Physics Laboratory'])
  expect([evalName(ev('a', MON), 'Data Structures'), evalName({ ...ev('a', MON), title: 'Quiz 2' }, 'Data Structures'), evalName({ ...ev('a', MON, '', '', 'Reminder'), title: 'Buy a file' }, '')]).toEqual(['Data Structures quiz', 'Data Structures Quiz\u00a02', 'Buy a file'])
  expect([termName('2-2', '2026-12-26'), termName('2-2', '2027-01-04'), termName('3-1', '2027-08-04')]).toEqual(['second semester 2026-27', 'second semester 2026-27', 'first semester 2027-28'])
})
