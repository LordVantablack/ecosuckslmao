import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { makeBackup, readBackup } from '../src/data/backup'
import { CgDb } from '../src/data/db'
import { c } from './helpers'

const list = [{ ...c('1-1', 'CS F111', 4, 'A-'), picks: { L: 2, T: 1 } }, c('1-1', 'BITS K101', 0.5, 'GD'), c('1-2', 'X', 3, null), c('2-1', 'Y', 3, 'NC')]

describe('backup', () => {
  it('comes back exactly the same', () => expect(readBackup(makeBackup(list))).toEqual(list))
  const broken: [string, string][] = [
    ['not json', 'hello'],
    ['another app', '{"courses":[]}'],
    ['a future version', '{"app":"cg","version":99,"courses":[]}'],
    ['a made-up grade', makeBackup([{ ...list[0]!, grade: 'S+' as any }])],
    ['negative units', makeBackup([{ ...list[0]!, units: -3 }])],
    ['third-of-a-unit', makeBackup([{ ...list[0]!, units: 0.3 }])],
    ['text units', makeBackup([{ ...list[0]!, units: '4' as any }])],
    ['an unknown semester', makeBackup([{ ...list[0]!, sem: '9-9' }])],
    ['duplicate ids', makeBackup([list[0]!, list[0]!])],
    ['a grade named after an object method', makeBackup([{ ...list[0]!, grade: 'toString' as any }])],
  ]
  for (const [name, text] of broken) it(`refuses ${name}`, () => expect(() => readBackup(text)).toThrow())
})

it('grades survive closing and reopening the app', async () => {
  const a = new CgDb('t1')
  await a.courses.bulkPut(list)
  a.close()
  const b = new CgDb('t1')
  expect((await b.courses.toArray()).sort((x, y) => x.order - y.order)).toEqual(list)
})
