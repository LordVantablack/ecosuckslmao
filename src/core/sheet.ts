import { codeKey } from './cgpa'
import { isGrade } from './grades'
import type { Counts, Grade } from './types'

/** A piece of text and where it sits. y grows downwards. */
export interface Bit { text: string; x: number; y: number; w: number; page: number }
export interface SheetCourse { sem: string; code: string; title: string; units: number; grade: Grade | null; /** from its tag, when it has one */ counts?: Counts }
/** A row that couldn't be read in full, with what could. Units are null when even those are missing. */
export interface Partial { raw: string; sem: string; code: string; title: string; units: number | null; counts?: Counts }
export interface Sheet { courses: SheetCourse[]; cgpa: number | null; unread: string[]; /** the unread rows someone can finish by picking a grade */ partial: Partial[]
  /** how many electives of each kind the whole degree needs, where the sheet says so clearly */ electives: { [K in Exclude<Counts, 'core' | 'none'>]?: Need }
  /** what's still to take, by code. Null when that part is missing or a row in it couldn't be read. */ pending: Named[] | null }
export interface Need { courses: number; units: number }
interface Named { code: string; units: number }

/** A semester's heading, and the middle of it. */
interface Head { sem: string; at: number }

const CODE = /^([A-Z]{2,5})\s{0,3}([A-Z]\d{3}(?:[A-Z](?![A-Za-z]))?(?:-\d)?)/
const HEADER = /(FIRST|SECOND)\s+SEMESTER\s+(\d{4})\s*-\s*\d{4}|SUMMER\s+TERM\s+(\d{4})\s*-\s*\d{4}/gi
/** What a tag says a course counts as. R marks a repeat, which says nothing about that. */
const TAGS = new Map<string, Counts | null>([['CDC', 'core'], ['DEL', 'del'], ['HEL', 'hel'], ['HUEL', 'hel'], ['EL', 'open'], ['OPEL', 'open'], ['R', null]])
/** Some courses have their grade written out. */
const WORDS: Record<string, string> = { GOOD: 'GD', POOR: 'PR', CLEARED: 'CLR' }
const ROW = 3

/**
 * Reads an ERP performance sheet by position. Semesters sit side by side, so
 * each row is cut where a course code starts, and each piece belongs to the
 * semester heading above that column.
 *
 * Layout knowledge from Tabulr's parser (MIT, Aryan Dalmia); this is a
 * separate implementation.
 */
export function readSheet(bits: Bit[]): Sheet {
  const lines = toLines(bits)
  const all = lines.map((l) => l.map((b) => b.text).join(' '))
  const cg = /CGPA\s*:?\s*(\d{1,2}(?:\.\d{1,3})?)/i.exec(all.join('\n'))

  // Counted from the first year on the sheet. A year taken off still counts, so later semesters keep their number.
  const seen = [...new Set([...all.join('\n').matchAll(HEADER)].map((m) => Number(m[2] ?? m[3])))].sort()
  // The app stops at fifth year. Someone who took longer, with a gap, has the gap closed up instead.
  const years = seen.at(-1)! - seen[0]! < 5 ? Array.from({ length: 5 }, (_, i) => seen[0]! + i) : seen
  const unread: string[] = []
  const partial: Partial[] = []
  const courses: SheetCourse[] = []
  let heads: Head[] = []
  let pending: Named[] | null = null

  for (const [i, line] of lines.entries()) {
    const text = all[i]!
    if (/Pending\s+Courses/i.test(text)) { pending = pendingIn(lines.slice(i + 1)); break } // what's left to take, not what was taken
    const found = headings(line, years)
    if (found.length) { heads = under(heads, found); continue }

    const starts = line.flatMap((b, k) => (codeAt(line, k) ? [k] : []))
    starts.forEach((s, n) => {
      const piece = line.slice(s, starts[n + 1])
      const raw = piece.map((b) => b.text).join(' ').replace(/\s+/g, ' ').trim()
      const m = CODE.exec(raw)!
      const code = `${m[1]} ${m[2]}`
      const rest = raw.slice(m[0].length).trim()
      // name, units, then maybe a grade and a tag
      const r = /^(.*?)\s*(\d{1,2}(?:\.\d{1,2})?)((?:\s+(?:[A-Z]{1,4}-?|Good|Poor|Cleared|CLEARED))*)$/.exec(rest)
      const head = headFor(heads, piece[0]!.x)
      const lost = (title: string, units: number | null, as = {}) => { unread.push(raw); if (head) partial.push({ raw, sem: head, code, title, units, ...as }) }
      if (!r || !head) return lost(rest, null)
      const tail = r[3]!.trim().split(/\s+/).filter(Boolean).map((t) => WORDS[t.toUpperCase()] ?? t)
      const kind = tail.map((t) => TAGS.get(t)).find((k) => k)
      const as = kind ? { counts: kind } : {}
      const marks = tail.filter((t) => !TAGS.has(t))
      const grade = marks[0] === undefined ? null : isGrade(marks[0]) ? marks[0] : undefined
      if (grade === undefined || marks.length > 1) return lost(r[1]!.trim(), Number(r[2]), as)
      courses.push({ sem: head, code, title: r[1]!.trim(), units: Number(r[2]), grade, ...as })
    })
  }
  return { courses: once(courses), cgpa: cg && Number(cg[1]) <= 10 ? Number(cg[1]) : null, unread, partial, electives: electivesIn(all), pending }
}

/**
 * "Count of Electives Required, Completed" and "Count of Units Required, Completed" are rows with HEL, DEL and EL
 * each followed by those two numbers. A kind that's missing from either, or given twice with different numbers, is left out.
 */
function electivesIn(all: string[]): Sheet['electives'] {
  const needed = (row: RegExp, tag: string) => {
    const n = new Set(all.filter((t) => row.test(t)).flatMap((t) => [...t.matchAll(new RegExp(`(?<![A-Z])${tag}\\s*:?\\s*(\\d{1,3}(?:\\.\\d{1,2})?)[\\s,/]+\\d`, 'g'))]).map((m) => Number(m[1])))
    return n.size === 1 ? [...n][0]! : null
  }
  const out: Sheet['electives'] = {}
  for (const [tag, kind] of [['HEL', 'hel'], ['DEL', 'del'], ['EL', 'open']] as const) {
    const courses = needed(/Count\s+of\s+Electives/i, tag), units = needed(/Count\s+of\s+Units/i, tag)
    if (courses !== null && units !== null && Number.isInteger(courses) && (courses === 0) === (units === 0)) out[kind] = { courses, units }
  }
  return out
}

function pendingIn(lines: Bit[][]): Named[] | null {
  const out: Named[] = []
  for (const line of lines) {
    const starts = line.flatMap((_, k) => (codeAt(line, k) ? [k] : []))
    for (const [n, s] of starts.entries()) {
      const raw = line.slice(s, starts[n + 1]).map((b) => b.text).join(' ').replace(/\s+/g, ' ').trim()
      const m = CODE.exec(raw)!, units = /\s(\d{1,2}(?:\.\d{1,2})?)$/.exec(raw.slice(m[0].length))
      if (!units) return null
      out.push({ code: `${m[1]} ${m[2]}`, units: Number(units[1]) })
    }
  }
  return out
}

/** Practice School and the thesis are a choice of their own, not part of the core. */
const APART = /^BITSF(221|412|413|42[1-5]T)$/
/**
 * The degree's core, which the sheet doesn't count: every course without an elective tag that was taken or is being taken, and
 * every one still to take. A repeat counts once. Null if anything on the sheet couldn't be read, since it would come out short.
 */
export function coreIn(s: Sheet, courses: Pick<SheetCourse, 'code' | 'units' | 'grade' | 'counts'>[]): Need | null {
  if (s.unread.length || !s.pending) return null
  const units = new Map<string, number>()
  const electives = new Set(courses.filter((c) => c.counts && c.counts !== 'core').map((c) => codeKey(c.code)))
  const taken = courses.filter((c) => c.grade !== 'W' && c.grade !== 'NC')
  for (const c of [...s.pending, ...taken]) {
    const key = codeKey(c.code)
    if (!electives.has(key) && !APART.test(key)) units.set(key, c.units)
  }
  return { courses: units.size, units: [...units.values()].reduce((a, b) => a + b, 0) }
}

/** The same row printed twice (a table carried over a page) counts once. */
function once(l: SheetCourse[]) {
  const seen = new Set<string>()
  return l.filter((c) => {
    const k = `${c.sem} ${codeKey(c.code)}`
    return !seen.has(k) && seen.add(k)
  })
}

function toLines(bits: Bit[]): Bit[][] {
  const out: Bit[][] = []
  for (const b of bits.filter((b) => b.text.trim()).sort((a, b) => a.page - b.page || a.y - b.y)) {
    const last = out.at(-1)
    if (last && last[0]!.page === b.page && Math.abs(last[0]!.y - b.y) <= ROW) last.push(b)
    else out.push([b])
  }
  return out.map((l) => l.sort((a, b) => a.x - b.x))
}

/** "CS F111" may arrive as one piece of text or as two. */
function codeAt(line: Bit[], k: number) {
  const t = line[k]!.text.trim()
  if (CODE.test(t)) return true
  return /^[A-Z]{2,5}$/.test(t) && /^[A-Z]\d{3}/.test(line[k + 1]?.text.trim() ?? '') && !/^[A-Z]{2,5}\s*$/.test(line[k + 1]!.text)
}

function headings(line: Bit[], years: number[]) {
  // Join the row but remember where each letter came from, so split headings still get a position.
  let text = ''
  const at: number[] = []
  for (const b of line) {
    for (let i = 0; i < b.text.length; i++) at.push(b.x + (b.w * i) / b.text.length)
    at.push(b.x + b.w)
    text += b.text + ' '
  }
  return [...text.matchAll(HEADER)].map((m) => {
    const year = years.indexOf(Number(m[2] ?? m[3])) + 1
    const sem = m[1] ? `${year}-${m[1].toUpperCase() === 'FIRST' ? 1 : 2}` : `S${year}`
    return { sem, at: (at[m.index]! + at[m.index + m[0].length - 1]!) / 2 }
  })
}

const COLUMN = 80
/**
 * The headings in force after a row of them. A heading on its own only takes over its own column, since the table
 * beside it can be longer. One between two columns is over the whole page.
 */
function under(old: Head[], found: Head[]): Head[] {
  const rest = old.filter((h) => Math.abs(h.at - found[0]!.at) > COLUMN)
  if (found.length > 1 || (old.length > 1 && rest.length === old.length)) return found
  return [...rest, ...found].sort((a, b) => a.at - b.at)
}

/** Headings are centred over their table, so take the first one whose middle is right of the code. */
function headFor(heads: Head[], x: number) {
  return (heads.find((h) => h.at > x) ?? heads.at(-1))?.sem
}

/** What the whole degree needs, for the kinds this sheet is sure about. `courses` are its rows, with any finished by hand. */
export function needsIn(s: Sheet, courses: Parameters<typeof coreIn>[1]): { [K in Exclude<Counts, 'none'>]?: Need } {
  const core = coreIn(s, courses)
  return { ...(core && { core }), ...s.electives }
}
