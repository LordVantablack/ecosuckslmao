/**
 * The courses a branch usually takes in a semester, for filling in a new account.
 * PLACEHOLDER: typed in from BITS's published semester charts, December 2026. Goa may run some of them
 * in the other semester, so people must be able to remove any. Branch codes are the ones in a BITS ID.
 *   bits-pilani.ac.in/wp-content/uploads/DETAILS_OF_PROGRAMMES.pdf (most branches, and dual degrees)
 *   bits-pilani.ac.in/wp-content/uploads/Document-B.E.Math-Computing.pdf (AD, less MAC F342, which isn't in the catalogue)
 *   web.bits-pilani.ac.in/uploads/EEE_Dubai/ECOM_SemWise_Course.pdf (AC, the Dubai chart)
 * No chart found yet for AJ (Environmental and Sustainability) or B7 (Semiconductor and Nanoscience).
 */
import data from './usual.json'

const charts: Record<string, Record<string, string[]>> = data
const LATER: Record<string, string> = { '3-1': '2-1', '3-2': '2-2', '4-1': '3-1', '4-2': '3-2' }

/** Each entry is the codes that would do: usually one, or a choice such as Economics or Management. */
export function usual(branches: string[], sem: string): string[][] {
  if (sem[0] === '1') return (data.all[sem as keyof typeof data.all] ?? []).map((c) => [c])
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

/** '2025' and a date to '2-2'. The first semester runs August to December, the second January to July. */
export function semesterNow(joined: number, on: Date): string | null {
  const first = on.getMonth() >= 7, year = on.getFullYear() - joined + (first ? 1 : 0)
  return year >= 1 && year <= 5 ? `${year}-${first ? 1 : 2}` : null
}
