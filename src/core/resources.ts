import { codeKey } from './cgpa'
import { branchOf, canManageUploads, type Person } from './roles'

/** Handouts, notes and past papers. A file is always a PDF: photos are turned into one before they're sent. */
export const KINDS = [['handout', 'Handout'], ['paper', 'Past paper'], ['notes', 'Notes'], ['practice', 'Practice'], ['other', 'Other']] as const
export type Kind = (typeof KINDS)[number][0]
export const EXAMS = ['Midsem', 'Compre', 'Quiz', 'Lab test'] as const
export type Exam = (typeof EXAMS)[number]

/** After shrinking. Anything bigger is shared as a link, so the free storage goes further. */
export const MAX_FILE = 10 * 1024 * 1024
export const MAX_COURSES = 8

/** What has to be filled in for every upload. */
export interface Details {
  /** Course keys like 'CSF213' */
  courses: string[]
  kind: Kind
  /** Only for a past paper, where it's required */
  exam: Exam | ''
  /** The year the academic year starts in: 2025 for 2025-26 */
  year: number
  /** 0 when they aren't sure */
  sem: 0 | 1 | 2
  /** Required for notes, practice and other. Optional extra words otherwise. */
  title: string
}
export interface Resource extends Details { id: string; version: number; /** set for links */ url?: string; /** bytes, for files */ size?: number; pages?: number; /** words from inside the PDF, for search */ terms?: string; at: number; /** only sent to people who can edit it */ flags?: number; /** who sent it, only for the same people */ by?: string }
export type ResourceChange = Resource | { id: string; deleted: true }
export type State = 'live' | 'removed'
/** Your own, or one you can deal with. */
export interface Handled extends Resource { state: State; reason: string; mine: boolean }

/** 2026 in December 2026 and in May 2027. */
export const yearNow = (d: Date) => d.getFullYear() - (d.getMonth() >= 6 ? 0 : 1)
export const yearText = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`
/** 'CSF213' to 'CS F213' */
export const spaced = (key: string) => key.replace(/^([A-Z]+?)([A-Z]\d)/, '$1 $2')

/** Clean details, or a sentence saying what's missing. */
export function cleanDetails(x: any, now: Date): Details | string {
  const courses = Array.isArray(x?.courses) ? [...new Set<string>(x.courses.map((c: unknown) => codeKey(String(c))))] : []
  if (!courses.length) return 'Choose which course this is for.'
  if (courses.length > MAX_COURSES) return `Choose up to ${MAX_COURSES} courses.`
  if (!courses.every((c) => branchOf(c))) return 'One of those course codes doesn’t look right.'
  const kind = KINDS.find((k) => k[0] === x.kind)?.[0]
  if (!kind) return 'Choose what this is, such as a handout or a past paper.'
  const exam = kind === 'paper' ? EXAMS.find((e) => e === x.exam) : ''
  if (exam === undefined) return 'Choose which exam this paper is from.'
  if (!Number.isInteger(x.year) || x.year < 1990 || x.year > yearNow(now) + 1) return 'Choose which year this is from.'
  if (![0, 1, 2].includes(x.sem)) return 'Choose the semester, or Not sure.'
  const title = String(x.title ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim()
  if (title.length > 120) return 'Keep the name under 120 characters.'
  if (!title && kind !== 'handout' && kind !== 'paper') return 'Give it a name, such as “Unit 2 trees”.'
  return { courses, kind, exam, year: x.year, sem: x.sem, title }
}

/** 'Midsem paper, 2025-26 Sem 1' */
export function label(r: Details): string {
  const what = r.kind === 'paper' ? `${r.exam} paper` : r.kind === 'handout' ? 'Handout' : ''
  return [what, r.title].filter(Boolean).join(': ')
}
export const whenOf = (r: Details) => yearText(r.year) + (r.sem ? ` Sem ${r.sem}` : '')
export const sizeText = (b: number) => (b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : `${(b / 1e6).toFixed(1)} MB`)

/** An http(s) address with a real-looking host and no hidden sign-in part, or null. */
export function cleanLink(s: unknown): URL | null {
  if (typeof s !== 'string' || s.length > 500) return null
  let u: URL
  try { u = new URL(/^https?:\/\//i.test(s.trim()) ? s.trim() : `https://${s.trim()}`) } catch { return null }
  if (u.username || u.password || u.port || !/^([a-z\d-]+\.)+[a-z][a-z\d-]*$/i.test(u.hostname)) return null
  return u
}
export const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '')

/** The same page in different clothes gives the same key: a Drive file shared twice, a YouTube short link, tracking tags. */
export function linkKey(u: URL): string {
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, '')
  const drive = /(^|\.)google\.com$/.test(host) && (/\/(?:d|folders)\/([\w-]{15,})/.exec(u.pathname)?.[1] ?? /^[\w-]{15,}$/.exec(u.searchParams.get('id') ?? '')?.[0])
  if (drive) return `google:${drive}`
  const list = u.searchParams.get('list')
  const video = host === 'youtu.be' ? u.pathname.slice(1).split('/')[0] : host === 'youtube.com' ? u.searchParams.get('v') ?? /^\/(?:shorts|live|embed)\/([\w-]+)/.exec(u.pathname)?.[1] : ''
  if (video) return `youtube:${video}`
  if (host === 'youtube.com' && list) return `youtube:${list}`
  const q = [...u.searchParams].filter(([k]) => !/^(utm_\w+|fbclid|gclid|igshid|si|usp|ref|share\w*|authuser)$/i.test(k)).sort((a, b) => (a[0] + a[1] < b[0] + b[1] ? -1 : 1))
  return host + u.pathname.replace(/\/+$/, '') + (q.length ? `?${new URLSearchParams(q)}` : '')
}

const DULL = new Set('about above after again also answer answers before being below between both could course does done during each exam following from given have having here into itself marks more most must only other page pages question questions same section should show some such than that their them then there these they this those through time total under until using very what when where which while will with would write your pilani campus birla institute technology science semester'.split(' '))
/** The words a PDF is really about, most used first. Short enough that every phone can hold them for every file. */
export function termsOf(text: string): string {
  const seen = new Map<string, number>()
  for (const w of text.toLowerCase().match(/[a-z][a-z+#-]{3,23}/g) ?? []) if (!DULL.has(w)) seen.set(w, (seen.get(w) ?? 0) + 1)
  return cleanTerms([...seen].sort((a, b) => b[1] - a[1]).slice(0, 80).map((e) => e[0]).join(' '))
}
export const cleanTerms = (s: unknown) => (typeof s === 'string' ? s : '').toLowerCase().replace(/[^a-z+# -]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600)

export const SKETCH = 16
/**
 * A fingerprint of what a PDF says: two saves of one document share nearly all 16 numbers, and unrelated ones share none.
 * Null when there's too little text to tell, as in a scan.
 */
export function sketch(text: string): number[] | null {
  const w = text.toLowerCase().match(/[\p{L}\d]+/gu) ?? []
  if (w.length < 40) return null
  const low = new Array<number>(SKETCH).fill(0xffffffff)
  for (let i = 0; i + 4 <= w.length; i++) {
    let h = 2166136261
    for (const c of w.slice(i, i + 4).join(' ')) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
    for (let k = 0; k < SKETCH; k++) {
      let x = Math.imul(h ^ Math.imul(k + 1, 0x9e3779b1), 0x85ebca6b)
      x = (x ^ (x >>> 13)) >>> 0
      x = Math.imul(x, 0xc2b2ae35)
      x = (x ^ (x >>> 16)) >>> 0
      if (x < low[k]!) low[k] = x
    }
  }
  return low.map((x, k) => k * 2 ** 32 + x)
}

const text = (b: Uint8Array) => { let s = ''; for (const c of b) s += String.fromCharCode(c); return s }
const RISKY: Record<string, string> = {
  JavaScript: 'That PDF has a script in it, so it can’t be shared. Print it to a new PDF and try that.',
  Launch: 'That PDF tries to open other programs, so it can’t be shared.',
  EmbeddedFile: 'That PDF has other files packed inside it, so it can’t be shared.',
}
RISKY.EmbeddedFiles = RISKY.EmbeddedFile!
/** Looks for risky names in the bytes as they are, including ones disguised as /J#61vaScript. Compressed parts aren't unpacked, so a name in one is missed. */
function risk(b: Uint8Array): string {
  for (let i = b.indexOf(47); i >= 0; i = b.indexOf(47, i + 1)) {
    const c = b[i + 1]
    if (c !== 74 && c !== 76 && c !== 69 && c !== 35) continue // J, L, E or an escape
    const name = /^[\w#]*/.exec(text(b.subarray(i + 1, i + 42)))![0].replace(/#([\da-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    if (Object.hasOwn(RISKY, name)) return RISKY[name]!
  }
  return ''
}
/** Why these bytes can't be accepted, or ''. It never unpacks anything, so there's no bomb to set off. */
export function pdfProblem(b: Uint8Array): string {
  if (!b.length) return 'That file is empty.'
  if (b.length > MAX_FILE) return `That’s over ${MAX_FILE / 1048576} MB. Share it as a link instead.`
  if (text(b.subarray(0, 5)) !== '%PDF-') return 'That isn’t a PDF.'
  if (!text(b.subarray(-2048)).includes('%%EOF')) return 'That PDF is cut off or damaged. Download it again and retry.'
  if (text(b.subarray(-65557)).includes('PK\x05\x06')) return 'That PDF has a zip file hidden in it, so it can’t be shared.'
  return risk(b)
}

/** Reads what it can from a file name such as 'CS F213 midsem 2023-24.pdf', to save typing. People check it before sending. */
export function guess(name: string, now: Date, known: (key: string) => boolean = () => true): Partial<Details> {
  const s = ` ${name.replace(/\.\w{2,4}$/, '').replace(/[_.()[\]+]+/g, ' ')} `
  const out: Partial<Details> = {}
  for (const m of s.matchAll(/(?<![A-Z])([A-Z]{2,5})[\s-]*([A-Z])\s?(\d{3}[A-Z]?)(?![A-Z\d])/gi)) {
    const key = codeKey(m[1]! + m[2]! + m[3]!)
    if (branchOf(key) && known(key)) { out.courses = [key]; break }
  }
  const exam = /mid[\s-]*sem/i.test(s) ? 'Midsem' : /\bcompre(?!ssi)/i.test(s) ? 'Compre' : /\bquiz/i.test(s) ? 'Quiz' : /\blab\s*(test|exam)/i.test(s) ? 'Lab test' : ''
  if (/hand\s*-?out/i.test(s)) out.kind = 'handout'
  else if (/\b(notes?|slides?|lectures?)\b/i.test(s)) out.kind = 'notes'
  else if (/\b(tut|tutorials?|practice|assignments?|problem)\b/i.test(s)) out.kind = 'practice'
  else if (exam || /\b(pyq|paper|qp)\b/i.test(s)) { out.kind = 'paper'; if (exam) out.exam = exam }
  const span = /(?<!\d)(20\d\d)\s*[-–/]\s*(?:20)?(\d\d)(?!\d)/.exec(s)
  const one = /(?<!\d)(20\d\d)(?!\d)/.exec(s)
  if (span && (Number(span[1]) + 1) % 100 === Number(span[2])) out.year = Number(span[1])
  else if (one) out.year = Number(one[1])
  if (out.year && out.year > yearNow(now)) delete out.year
  const sem = (/\b(first|second|1st|2nd|i|ii)\s+sem/i.exec(s) ?? /(?<!mid[\s-]*)\bsem(?:ester)?\s*-?\s*(1|2|ii|i)\b/i.exec(s))?.[1]?.toLowerCase()
  if (sem) out.sem = ['2', 'ii', 'second', '2nd'].includes(sem) ? 2 : 1
  return out
}

/** 'cs f213' and 'CSF2' are the start of a course code, so they should find that course and not every page with a 'cs' in it. */
export const looksLikeCode = (q: string) => /^[a-z]{2,5}\s*[a-z]\d{1,3}[a-z]?$/i.test(q.trim())
export type Sort = 'new' | 'year' | 'course'
export interface Filter { q?: string; kind?: Kind | ''; year?: number; /** decides which courses count; leave out for all */ course?: (key: string) => boolean; sort?: Sort }
/** Every word has to appear somewhere: the name, the kind, the year, or a course's code or title. */
export function findResources(all: Resource[], f: Filter, titleOf: (key: string) => string): Resource[] {
  const words = (f.q ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  const tight = words.join('')
  const hits = all.filter((r) => {
    if ((f.kind && r.kind !== f.kind) || (f.year && r.year !== f.year) || (f.course && !r.courses.some(f.course))) return false
    if (!words.length) return true
    const codes = r.courses.map((c) => c.toLowerCase())
    if (codes.some((c) => c.startsWith(tight))) return true
    if (looksLikeCode(f.q!)) return false
    const hay = [label(r), KINDS.find((k) => k[0] === r.kind)![1], r.kind === 'paper' ? 'pyq question exam' : '', whenOf(r), r.year + 1, ...r.courses.flatMap((c) => [spaced(c), c, titleOf(c)]), r.url ? `link ${hostOf(r.url)}` : 'pdf', r.terms ?? ''].join(' ').toLowerCase()
    return words.every((w) => hay.includes(w))
  })
  const latest = (a: Resource, b: Resource) => b.year - a.year || b.sem - a.sem || b.at - a.at
  return hits.sort(f.sort === 'new' ? (a, b) => b.at - a.at : f.sort === 'course' ? (a, b) => a.courses[0]!.localeCompare(b.courses[0]!) || latest(a, b) : latest)
}

/** Who can edit it, take it down and put it back: anyone who looks after a course it's under. */
export const canManage = (u: Person, r: { courses: string[] }) => r.courses.some((c) => canManageUploads(u, c))
