import type { Offering, Section, Slot, Timetable } from '../core/timetable'
import type { Entry } from './catalog'

/**
 * A made-up timetable for trying the app on your own computer once the real one has run out. Never in the hosted app.
 * Every course is in it. Classes, rooms and exam dates are invented, and nobody is named as teaching what they don't.
 */
const MWF = [0, 2, 4], TT = [1, 3]
const TIMES: Slot[][] = [
  ...[2, 3, 4, 5].map((h) => MWF.map((d): Slot => [d, h])),
  ...[2, 3, 4, 5].map((h) => TT.map((d): Slot => [d, h])),
  MWF.map((d): Slot => [d, 10]),
]
const HALLS = ['LT1', 'LT2', 'DLT5', 'DLT7', 'DLT8', 'C302', 'C304', 'C305', 'LT4']
const LABS = ['CC 219', 'D101', 'D102']
const lab = (n: number, day: number): Section => ['P', n, '', [[day, 7], [day, 8]], LABS[n % LABS.length]!]

/** `together` is lists of courses taken at the same time, which get different hours. */
export function sampleTimetable(real: Timetable, all: Entry[], together: string[][], today: string): Timetable {
  // two weeks early, as setup does, so it's there before the semester starts
  const on = new Date(Date.parse(today) + 14 * 86400000), month = on.getUTCMonth(), first = month >= 7
  const year = on.getUTCFullYear() - (first ? 0 : 1)
  const [mid, end] = first ? [`${year}-10`, `${year}-12`] : [`${year + 1}-03`, `${year + 1}-05`]

  const time = new Map<string, number>()
  for (const list of together) for (const code of list) {
    if (time.has(code)) continue
    const used = new Set(together.filter((l) => l.includes(code)).flat().map((c) => time.get(c)))
    time.set(code, TIMES.findIndex((_, i) => !used.has(i)))
  }
  const courses: Timetable['courses'] = {}
  for (const [code, title, units] of all) {
    const was = real.courses[code]
    const found = time.get(code) ?? -1
    const t = found >= 0 ? found : [...code].reduce((n, c) => n + c.charCodeAt(0), 0) % TIMES.length
    // Projects and theses have no classes in the real one either.
    if (was && !was.s.length) { courses[code] = { ...was, m: null, c: null }; continue }
    const s: Section[] = [['L', 1, was?.s.find((x) => x[0] === 'L')?.[2] ?? '', TIMES[t]!, HALLS[t]!]]
    if (t === 0 || t === 2) s.push(['T', 1, '', [[t, 9]], HALLS[t]!])
    // one course in each list has something to choose
    if (t === 1) s.push(...[1, 3, 4].map((day, i): Section => (/^(ECON|MGTS|MATH|FIN|HSS|GS) /.test(code) ? ['T', i + 1, '', [[day, 9]], HALLS[i]!] : lab(i + 1, day))))
    if (t === 3) s.push(lab(1, 2))
    const day = (n: number) => String(n + t).padStart(2, '0')
    courses[code] = { t: title, u: units, m: [`${mid}-${day(8)}`, '09:30', '11:00'], c: [`${end}-${day(6)}`, '10:00', '13:00'], s } satisfies Offering
  }
  return { term: `${year}-${String(year + 1).slice(2)}, ${first ? 'first' : 'second'} semester`, courses }
}
