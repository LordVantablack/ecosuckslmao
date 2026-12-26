import { codeKey } from '../core/cgpa'
import type { Offering, Timetable } from '../core/timetable'
let t: Promise<{ term: string; all: Timetable; compres: [string, string]; find: (code: string) => Offering | undefined }> | null = null
export const loadTimetable = () => (t ??= import('./timetable.json').then((m) => {
  const data = m.default as unknown as Timetable
  const by = new Map(Object.entries(data.courses).map(([k, v]) => [codeKey(k), v]))
  const c = Object.values(data.courses).flatMap((v) => (v.c ? [v.c[0]] : [])).sort()
  return { term: data.term, all: data, compres: [c[0] ?? '', c.at(-1) ?? ''] as [string, string], find: (code: string) => by.get(codeKey(code)) }
}))
