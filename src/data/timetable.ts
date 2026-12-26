import { codeKey } from '../core/cgpa'
import type { Offering, Timetable } from '../core/timetable'
let t: Promise<{ term: string; /** the last compre, after which there are no classes from it */ until: string; codes: string[]; find: (code: string) => Offering | undefined }> | null = null
export const loadTimetable = () => (t ??= import('./timetable.json').then((m) => {
  const data = m.default as unknown as Timetable
  const by = new Map(Object.entries(data.courses).map(([k, v]) => [codeKey(k), v]))
  const until = Object.values(data.courses).map((v) => v.c?.[0] ?? '').sort().at(-1) ?? ''
  return { term: data.term, until, codes: Object.keys(data.courses), find: (code: string) => by.get(codeKey(code)) }
}))
