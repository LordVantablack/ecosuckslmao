/**
 * The courses a branch usually takes in a semester, for filling in a new account.
 * PLACEHOLDER: typed in from BITS's published semester charts, December 2026. Goa may run some of them
 * in the other semester, so people must be able to remove any. Branch codes are the ones in a BITS ID.
 *   bits-pilani.ac.in/wp-content/uploads/DETAILS_OF_PROGRAMMES.pdf (most branches, and dual degrees)
 *   bits-pilani.ac.in/wp-content/uploads/Document-B.E.Math-Computing.pdf (AD, less MAC F342, which isn't in the catalogue)
 *   web.bits-pilani.ac.in/uploads/EEE_Dubai/ECOM_SemWise_Course.pdf (AC, the Dubai chart)
 * First year changed for people who joined in 2026, with U codes. `new` has the first semester from Pilani's registration package (31 July 2026),
 * with ME U103 for BITS U103 as in Goa's timetable. No second-semester list is out, so `maybe` is only what to offer, not what to tick.
 * `all` is the older first year, whose papers and notes are still worth finding.
 *   academic.bits-pilani.ac.in/Downloads/New_Admissions_Data/Registration_Package_I_Sem_2026_27_31_July_2026.pdf
 * `2024` is the first year for people who joined that year or before, and `2025` for that year alone, from Pilani's registration packages
 * (Registration_Package_31_July_2024_Revised.pdf and Registration_Package_2025_26_Updated_09_Aug_2025.pdf) for the first semester. The second has the rest
 * of the year's courses in the 2025-26 bulletin's charts. BITS K101 and BITS F225 have no letter grade, so they never start with an expected one.
 * AJ and B7 are from pages IV-13 and IV-26 of the 2025-26 bulletin, as are their course names and units in catalog.json.
 *   bits-pilani.ac.in/wp-content/uploads/uploadsnew/Academic-Bulletin-2025-26.pdf
 */
import { SEMESTERS, semRank } from '../core/semesters'
import data from './usual.json'

const { new: first, ...rest } = data
const charts: Record<string, Record<string, string[]>> = rest
const LATER: Record<string, string> = { '3-1': '2-1', '3-2': '2-2', '4-1': '3-1', '4-2': '3-2' }

/** Chemical shares its first year with the sciences, and a dual degree starts as an M.Sc. */
const science = (branches: string[]) => branches.some((b) => b[0] === 'B' || b === 'A1')

/** Each entry is the codes that would do: usually one, or a choice such as Economics or Management. */
export function usual(branches: string[], sem: string): string[][] {
  if (sem === '1-1' && branches.length) return (science(branches) ? first.science : first.engineering).map((c) => [c])
  if (sem[0] === '1') return []
  const msc = branches.find((b) => b[0] === 'B'), be = branches.find((b) => b[0] === 'A')
  // in a dual degree, the B.E. courses come a year later than they would alone
  const own = charts[msc ?? be ?? '']?.[sem] ?? [], second: string[] = (msc && be && charts[be]?.[LATER[sem] ?? '']) || []
  const seen = new Set<string>(), out: string[][] = []
  // courses both degrees share, such as Mathematics III, were done with the M.Sc.
  const done = msc && be ? new Set(['2-1', '2-2'].flatMap((s) => (s < sem ? charts[msc]?.[s] ?? [] : []))) : new Set<string>()
  for (const entry of [...own, ...second.filter((c) => !done.has(c) && !/^(ECON F211|MGTS F211)/.test(c))]) {
    if (!seen.has(entry)) out.push(entry.split('/'))
    seen.add(entry)
  }
  return out
}

/** What someone has usually taken before this semester, oldest first. Electives aren't known, so they're missing. */
export function usualBefore(branches: string[], joined: number, sem: string): { sem: string; codes: string[][] }[] {
  if (!branches.length) return []
  return SEMESTERS.filter((s) => semRank(s) < semRank(sem)).map((s) => {
    if (s === 'S2') return { sem: s, codes: [['BITS F221']] } // Practice School I
    if (s[0] === '1' && joined < 2026) return { sem: s, codes: (charts[joined < 2025 ? '2024' : '2025']![`${science(branches) ? 'science' : 'engineering'} ${s}`] ?? []).map((c) => [c]) }
    return { sem: s, codes: s[0] === 'S' ? [] : usual(branches, s) }
  }).filter((s) => s.codes.length)
}

/** First-year courses to offer without ticking any, when nobody knows yet which ones a branch takes. */
export const maybe = (branches: string[], sem: string): string[] => {
  const done = new Set(usual(branches, '1-1').flat())
  return sem === '1-2' && branches.length ? first.maybe.filter((c) => !done.has(c)) : []
}
/** Lists of courses taken in the same semester, the most-shared first. */
export const together = () => [first.science, first.engineering, first.maybe, ...Object.values(charts).flatMap((c) => Object.values(c).map((l) => l.flatMap((e) => e.split('/'))))]
/** Every first-year course, old and new. */
export const firstYear = () => [...data.all['1-1'], ...data.all['1-2'], ...first.science, ...first.engineering, ...first.maybe]

/** '2025' and a date to '2-2'. The first semester runs August to December, the second January to July. */
export function semesterNow(joined: number, on: Date): string | null {
  const first = on.getMonth() >= 7, year = on.getFullYear() - joined + (first ? 1 : 0)
  return year >= 1 && year <= 5 ? `${year}-${first ? 1 : 2}` : null
}
