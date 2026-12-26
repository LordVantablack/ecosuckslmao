/** Plain "2027-02-14" dates, worked out in UTC so time zones can't shift a day. */
const num = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000
const str = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10)
export const addDays = (d: string, n: number) => str(num(d) + n)
/** 0 = Monday */
export const weekday = (d: string) => (num(d) + 3) % 7
export const weekOf = (d: string) => Array.from({ length: 7 }, (_, i) => addDays(d, i - weekday(d)))
export function addMonths(d: string, n: number) {
  const m = +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1 + n
  const first = `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01`
  const last = new Date(Date.UTC(+first.slice(0, 4), +first.slice(5, 7), 0)).getUTCDate()
  return first.slice(0, 8) + String(Math.min(+d.slice(8), last)).padStart(2, '0')
}
/** Whole weeks covering the month. */
export function monthGrid(d: string) {
  const out: string[] = []
  for (let x = weekOf(d.slice(0, 8) + '01')[0]!; x.slice(0, 7) <= d.slice(0, 7); x = addDays(x, 7)) out.push(...weekOf(x))
  return out
}
export const say = (d: string, o: Intl.DateTimeFormatOptions) => new Date(d + 'T00:00Z').toLocaleDateString('en-IN', { ...o, timeZone: 'UTC' })
