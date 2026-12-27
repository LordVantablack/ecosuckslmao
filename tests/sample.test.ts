import { describe, expect, it } from 'vitest'
import catalog from '../src/data/catalog.json'
import real from '../src/data/timetable.json'
import type { Entry } from '../src/data/catalog'
import { sampleTimetable } from '../src/data/sample'
import { together, usual } from '../src/data/usual'
import { isOut, waiting } from '../src/core/home'
import { chosen, week, type Taken, type Timetable } from '../src/core/timetable'

const make = (today: string) => sampleTimetable(real as unknown as Timetable, catalog as Entry[], together(), today)
const last = (t: Timetable) => Object.values(t.courses).map((c) => c.c?.[0] ?? '').sort().at(-1)!
const taken = (t: Timetable, codes: string[], picks = {}): Taken[] => codes.map((code) => ({ id: code, code, offering: t.courses[code]!, picks }))

describe('the sample timetable', () => {
  const t = make('2026-12-27')
  it('is for the semester setup puts people in, and still running', () => {
    expect(t.term).toBe('2026-27, second semester')
    expect(isOut(t.term, last(t), '2-2', '2026-12-27')).toBe(true)
    expect(isOut(t.term, last(t), '2-2', '2027-04-20')).toBe(true)
    expect(make('2027-07-25').term).toBe('2027-28, first semester')
  })
  it('gives every branch classes that do not clash, whatever they choose', () => {
    for (const branch of ['A1', 'A3', 'A4', 'A7', 'A8', 'AA', 'AC', 'AD', 'B1', 'B2', 'B3', 'B4', 'B5']) for (const sem of ['2-2', '3-2']) {
      const codes = usual([branch], sem).map((or) => or[0]!)
      for (const P of [1, 2, 3]) {
        const blocks = week(taken(t, codes, { P, T: P }))
        expect(blocks.length, `${branch} ${sem}`).toBeGreaterThan(1)
        expect(blocks.filter((b) => b.clash), `${branch} ${sem}`).toEqual([])
      }
    }
  })
  it('leaves something to choose, and shows the rest without choosing', () => {
    const cs = taken(t, usual(['A7'], '2-2').map((or) => or[0]!))
    expect(waiting(cs)).toHaveLength(1)
    expect(cs.flatMap((c) => chosen(c.offering, {})).length).toBeGreaterThan(4)
  })
})
