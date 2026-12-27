import { describe, expect, it } from 'vitest'
import catalog from '../src/data/catalog.json'
import { BE, MSC, callName, flip, isId, joinedFor, makeId, newSem, readId, readMail, setupSem, unfinished, usualOptions } from '../src/core/setup'
import { BRANCHES } from '../src/core/branches'
import type { Entry } from '../src/data/catalog'

const all = catalog as Entry[]
const options = (be: string, msc: string, sem: string, taken: string[] = []) => usualOptions(be, msc, sem, all, (c) => taken.includes(c))

describe('who someone is', () => {
  it('reads the joining year and number from a BITS mail', () => {
    expect(readMail('f20250123@goa.bits-pilani.ac.in')).toEqual({ joined: 2025, number: '0123', first: true, campus: 'G' })
    expect(readMail('f20250123@pilani.bits-pilani.ac.in')?.campus).toBe('P')
    expect(readMail('h20250123@goa.bits-pilani.ac.in')?.first).toBe(false)
    expect(readMail('student@goa.bits-pilani.ac.in')).toBe(null)
  })
  it('makes the ID from the mail and the branch', () => {
    expect(makeId(2025, '0123', 'A7', '')).toBe('2025A7PS0123G')
    expect(makeId(2025, '0123', 'A7', 'B3')).toBe('2025B3A70123G')
    expect(makeId(2025, '0123', '', 'B3')).toBe('2025B3PS0123G')
    expect(makeId(2025, '0123', 'A7', '', 'P')).toBe('2025A7PS0123P')
  })
  it('reads a typed ID back, even half typed', () => {
    expect(readId('2025B3A70123G')).toEqual({ joined: 2025, be: 'A7', msc: 'B3' })
    expect(readId('2025A7PS')).toEqual({ joined: 2025, be: 'A7', msc: '' })
    expect(readId('20')).toEqual({ joined: 0, be: '', msc: '' })
    expect([isId('2025A7PS0123G'), isId('2025A7PS0123P'), isId('2025A7PS0123H'), isId('2025A7PS012G')]).toEqual([true, true, false, false])
  })
  it('offers every branch once', () => {
    expect([...BE, ...MSC].map((b) => b[0]).sort()).toEqual(BRANCHES.map((b) => b[0]).sort())
  })
  it('calls people by their nickname or first name', () => {
    expect(callName('', 'ARJUN MEHTA')).toBe('Arjun')
    expect(callName(' AJ ', 'ARJUN MEHTA')).toBe('AJ')
    expect(callName('', 'Arjun Mehta')).toBe('Arjun')
  })
})

describe('which semester to set up', () => {
  it('moves to the next one once exams are over', () => {
    expect(setupSem(2025, new Date(2026, 11, 1))).toBe('2-1')
    expect(setupSem(2025, new Date(2026, 11, 26))).toBe('2-2')
    expect(setupSem(2025, new Date(2027, 6, 25))).toBe('3-1')
  })
  it('always gives a real semester', () => {
    expect(setupSem(2019, new Date(2026, 9, 1))).toBe('5-1')
    expect(setupSem(2027, new Date(2027, 2, 1))).toBe('1-2')
  })
  it('agrees with the year someone picks', () => {
    for (const on of [new Date(2026, 9, 1), new Date(2026, 11, 26), new Date(2027, 2, 1), new Date(2027, 6, 25)])
      for (const y of [1, 2, 3, 4, 5]) expect(setupSem(joinedFor(y, on), on)[0]).toBe(String(y))
  })
})

describe('courses to tick', () => {
  const on = (l: { code: string; on: boolean }[]) => l.filter((o) => o.on).map((o) => o.code)
  it('ticks the usual ones, and one of any choice', () => {
    expect(on(options('A7', '', '2-2'))).toEqual(['CS F211', 'CS F212', 'CS F241', 'ECON F211'])
    expect(options('A7', '', '2-2').map((o) => o.code)).toContain('MGTS F211')
  })
  it('counts new first-year courses in credit hours', () => {
    expect(options('A7', '', '1-1').map((o) => o.units)).toEqual([12, 10, 12, 3, 6, 10])
  })
  it('swaps between the two in a choice, and leaves the rest alone', () => {
    const l = flip(options('A7', '', '2-2'), 'MGTS F211')
    expect(on(l)).toEqual(['CS F211', 'CS F212', 'CS F241', 'MGTS F211'])
    expect(on(flip(l, 'MGTS F211'))).toEqual(['CS F211', 'CS F212', 'CS F241'])
  })
  it('leaves out what they already took', () => {
    expect(on(options('A7', '', '2-2', ['ECON F211', 'CS F241']))).toEqual(['CS F211', 'CS F212'])
  })
  it('is empty for a branch with no chart', () => expect(options('A2', '', '2-2')).toEqual([]))
})

describe('putting setup off', () => {
  const p = (done: boolean, be = '', msc = '') => ({ done, be, msc })
  const mail = 'f20250123@goa.bits-pilani.ac.in'
  it('offers it again until there are courses and a branch', () => {
    expect(unfinished(p(true), mail, 0)).toBe(true)
    expect(unfinished(p(true, 'A7'), mail, 0)).toBe(true)
    expect(unfinished(p(true), mail, 5)).toBe(true)
    expect(unfinished(p(true, 'A7'), mail, 5)).toBe(false)
    expect(unfinished(p(true, '', 'B3'), mail, 5)).toBe(false)
  })
  it('says nothing during setup, or about a branch to people without one', () => {
    expect(unfinished(p(false), mail, 0)).toBe(false)
    expect(unfinished(p(true), 'h20250123@goa.bits-pilani.ac.in', 3)).toBe(false)
  })
})

describe('moving to the next semester', () => {
  const cs = { joined: 2025, be: 'A7', msc: '' }
  it('asks once exams are over, and not again after', () => {
    expect(newSem(cs, '2-1', new Date(2026, 11, 1), '2026-12-16')).toBe(null)
    expect(newSem(cs, '2-1', new Date(2026, 11, 26), '2026-12-16')).toBe('2-2')
    expect(newSem(cs, '2-2', new Date(2026, 11, 26), '2026-12-16')).toBe(null)
  })
  it('never asks before the timetable has said when the last exam is', () => expect(newSem(cs, '2-1', new Date(2026, 11, 26), null)).toBe(null))
  it('waits for a late last exam, but not for one a whole semester away', () => {
    expect(newSem(cs, '2-1', new Date(2026, 11, 19), '2026-12-20')).toBe(null)
    expect(newSem(cs, '2-1', new Date(2027, 0, 11), '2027-05-15')).toBe('2-2')
  })
  it('works after a summer term, and catches up someone who was away', () => {
    expect(newSem(cs, 'S1', new Date(2026, 7, 5))).toBe('2-1')
    expect(newSem(cs, '1-1', new Date(2027, 0, 11))).toBe('2-2')
  })
  it('stops when the degree does', () => {
    expect(newSem(cs, '4-2', new Date(2029, 7, 5))).toBe(null)
    expect(newSem({ ...cs, msc: 'B3' }, '4-2', new Date(2029, 7, 5))).toBe('5-1')
    expect(newSem({ ...cs, joined: 0 }, '2-1', new Date(2027, 0, 11))).toBe(null)
  })
})
