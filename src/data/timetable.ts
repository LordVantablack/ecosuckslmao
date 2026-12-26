import { codeKey } from '../core/cgpa'
import type { Offering, Timetable } from '../core/timetable'
let t: Promise<{ term: string; all: Timetable; find: (code: string) => Offering | undefined }> | null = null
export const loadTimetable = () => (t ??= import('./timetable.json').then((m) => {
  const data = m.default as unknown as Timetable
  const by = new Map(Object.entries(data.courses).map(([k, v]) => [codeKey(k), v]))
  return { term: data.term, all: data, find: (code: string) => by.get(codeKey(code)) }
}))
