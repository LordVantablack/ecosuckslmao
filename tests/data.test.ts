import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import type { Marks } from '../src/core/marks'
import { makeBackup, readBackup } from '../src/data/backup'
import { carryOver, imported } from '../src/data/carry'
import { shareScheme } from '../src/data/remote'
import { CgDb } from '../src/data/db'
import { c } from './helpers'

const list = [{ ...c('1-1', 'CS F111', 4, 'A-'), picks: { L: 2, T: 1 }, expected: 'B' as const }, c('1-1', 'BITS K101', 0.5, 'GD'), c('1-2', 'X', 3, null), c('2-1', 'Y', 3, 'NC')]

describe('backup', () => {
  it('comes back exactly the same', () => expect(readBackup(makeBackup(list))).toEqual(list))
  const broken: [string, string][] = [
    ['not json', 'hello'],
    ['another app', '{"courses":[]}'],
    ['a future version', '{"app":"cg","version":99,"courses":[]}'],
    ['a made-up grade', makeBackup([{ ...list[0]!, grade: 'S+' as any }])],
    ['a made-up expected grade', makeBackup([{ ...list[0]!, expected: 'NC' as any }])],
    ['negative units', makeBackup([{ ...list[0]!, units: -3 }])],
    ['third-of-a-unit', makeBackup([{ ...list[0]!, units: 0.3 }])],
    ['text units', makeBackup([{ ...list[0]!, units: '4' as any }])],
    ['an unknown semester', makeBackup([{ ...list[0]!, sem: '9-9' }])],
    ['duplicate ids', makeBackup([list[0]!, list[0]!])],
    ['a grade named after an object method', makeBackup([{ ...list[0]!, grade: 'toString' as any }])],
  ]
  for (const [name, text] of broken) it(`refuses ${name}`, () => expect(() => readBackup(text)).toThrow())
})

it('importing an ERP sheet keeps what you expected', () => {
  const [now] = carryOver([{ ...c('1-1', 'CS F111', 4, null), expected: 'B' }], [c('1-1', 'CS F111', 4, 'A')])
  expect(now).toMatchObject({ grade: 'A', expected: 'B' })
})
it('an ERP import removes the A’s the app filled in, and nothing anyone typed', () => {
  const start = { expected: 'A' as const, guess: true as const }
  const scored = { parts: [{ id: 'p', kind: 'Quiz' as const, name: 'Quiz', weight: 10, best: 1, items: [{ id: 'i', name: 'Quiz', out: 10, got: 7, guess: false, average: null }] }], goal: null }
  const old = [{ ...c('1-1', 'CS F111', 4, null), ...start }, { ...c('2-1', 'CS F211', 4, null), ...start }, { ...c('2-1', 'CS F214', 3, null), expected: 'B' as const }, { ...c('2-2', 'CS F212', 4, null), ...start, marks: scored }, c('3-1', 'CS F303', 4, null)]
  expect(imported(old, [c('1-1', 'CS F111', 4, 'B')]).map((x) => [x.code, x.grade])).toEqual([['CS F214', null], ['CS F212', null], ['CS F303', null], ['CS F111', 'B']])
})
it('keeps what a course counts as on a new import, unless the sheet says otherwise', () => {
  const old = [{ ...c('1-1', 'CS F111', 4, null), counts: 'open' as const }, { ...c('1-1', 'CS F211', 4, null), counts: 'open' as const }]
  expect(carryOver(old, [c('1-1', 'CS F111', 4, 'A'), { ...c('1-1', 'CS F211', 4, 'A'), counts: 'del' }]).map((x) => x.counts)).toEqual(['open', 'del'])
})

it('sharing how a course is marked sends no scores, and nothing else about the course', async () => {
  const sent: string[] = []
  vi.stubGlobal('fetch', async (_: string, r: RequestInit) => { sent.push(String(r.body)); return new Response('{}') })
  await shareScheme('CS F111', { goal: { total: 77.7 }, parts: [{ id: 'p', kind: 'Compre', name: 'Compre', weight: 100, best: 1, items: [{ id: 'i', name: 'Compre', out: 80, got: 61.5, guess: false, average: 40 }] }] } as Marks)
  vi.unstubAllGlobals()
  expect(sent).toHaveLength(1)
  expect(sent[0]).toContain('"average":40')
  expect(sent[0]).not.toMatch(/61\.5|77\.7|goal|grade|expected/)
})

it('grades survive closing and reopening the app', async () => {
  const a = new CgDb('t1')
  await a.courses.bulkPut(list)
  a.close()
  const b = new CgDb('t1')
  expect((await b.courses.toArray()).sort((x, y) => x.order - y.order)).toEqual(list)
})
