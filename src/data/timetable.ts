import { codeKey } from '../core/cgpa'
import { nowParts } from '../core/evals'
import type { Offering, Timetable } from '../core/timetable'

export interface Term {
  term: string
  /** the real timetable's courses, with who teaches them */ all: Timetable
  codes: string[]
  /** the last compre, or '' */ until: string
  find: (code: string) => Offering | undefined
  /** made-up classes, for trying the app on your own computer */ sample: boolean
}
const lastExam = (t: Timetable) => Object.values(t.courses).map((c) => c.c?.[0] ?? '').sort().at(-1) ?? ''

async function load(): Promise<Term> {
  const all = (await import('./timetable.json')).default as unknown as Timetable
  let data = all
  const today = nowParts().date
  const sample = __SAMPLE__ && today > lastExam(all)
  if (__SAMPLE__ && sample) {
    const [{ sampleTimetable }, { loadCatalog }, { together }] = await Promise.all([import('./sample'), import('./catalog'), import('./usual')])
    data = sampleTimetable(all, await loadCatalog(), together(), today)
  }
  const by = new Map(Object.entries(data.courses).map(([k, v]) => [codeKey(k), v]))
  return { term: data.term, all, codes: Object.keys(data.courses), until: lastExam(data), sample, find: (code) => by.get(codeKey(code)) }
}
let t: Promise<Term> | null = null
export const loadTimetable = () => (t ??= load())
