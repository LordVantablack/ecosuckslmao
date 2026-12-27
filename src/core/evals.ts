import { codeKey } from './cgpa'
import { addDays, say } from './dates'
import { clock, type Taken } from './timetable'

export const EVAL_KINDS = ['Quiz', 'Midsem', 'Compre', 'Lab', 'Assignment', 'Project', 'Reminder'] as const
export type EvalKind = (typeof EVAL_KINDS)[number]

export interface Eval {
  id: string
  kind: EvalKind
  /** course code, or '' for a personal reminder */
  code: string
  title: string
  /** 2027-02-14, in India */
  date: string
  /** 16:00, or '' if not announced */
  start: string
  end: string
  place: string
  /** syllabus, what to bring, anything */
  note: string
  link: string
  seatLink: string
  /** minutes before the start */
  alerts: number[]
  /** set when this fills in an exam from the timetable, so it shows once */
  exam?: string
  /** true for a timetable exam nobody has added details to */
  official?: boolean
  /** a reminder that's been ticked off */
  done?: boolean
}

export const ALERTS: [number, string][] = [[10080, '1 week'], [1440, '1 day'], [180, '3 hours'], [60, '1 hour'], [15, '15 min']]

/** Only for your own evals and reminders. The ones for a whole course go out ahead of time. */
export const OWN_ALERTS: [number, string][] = [...ALERTS, [0, 'At the time']]

/** Your own evals plus timetable exams, minus the exams you've added details to. */
export function allEvals(mine: Eval[], taken: Taken[]): Eval[] {
  const filled = new Set(mine.map((e) => e.exam).filter(Boolean))
  const official = taken.flatMap((t) =>
    ([['Midsem', t.offering.m], ['Compre', t.offering.c]] as const).flatMap(([kind, x]): Eval[] => {
      const exam = x && `${codeKey(t.code)}:${kind}:${x[0]}`
      if (!x || !exam || filled.has(exam)) return []
      return [{ id: exam, exam, kind, code: t.code, title: '', date: x[0], start: x[1] ?? '', end: x[2] ?? '', place: '', note: '', link: '', seatLink: '', alerts: [1440, 60], official: true }]
    }))
  return [...mine, ...official].sort((a, b) => key(a).localeCompare(key(b)))
}
const key = (e: Eval) => `${e.date} ${e.start || '99'} ${e.code}`

const day = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000
/** Today and the time as "2027-02-14" and "16:05". */
export function nowParts(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: `${p(d.getHours())}:${p(d.getMinutes())}` }
}
export function isPast(e: Eval, now = nowParts()) {
  return !!e.done || e.date < now.date || (e.date === now.date && !!(e.end || e.start) && (e.end || e.start) < now.time)
}
/** What to tell someone about the date they picked, or ''. It never stops them. `until` is the semester's last exam, if it's known. */
export function dateNote(date: string, today: string, until = ''): string {
  if (!realDate(date)) return '' // still typing the year
  if (date < today) return 'That date has already passed.'
  if (until && date > until) return `That’s after this semester’s last exam, on ${say(until, { day: 'numeric', month: 'long' })}.`
  return date > addDays(today, 183) ? 'That’s more than six months away. Check the year.' : ''
}
type Told = Pick<Eval, 'kind' | 'code' | 'title' | 'date' | 'start'>
/**
 * Whether a new eval is one that's there already. A course has one midsem or compre in a day, whatever time was typed.
 * A name the other doesn't have makes it a different one, so two quizzes on the same day can both be added.
 */
export function isSame(it: Told, old: Told): boolean {
  const name = (e: Told) => (e.title.trim() || e.kind).toLowerCase()
  return it.kind !== 'Reminder' && it.kind === old.kind && !!codeKey(it.code) && codeKey(it.code) === codeKey(old.code) && it.date === old.date
    && (it.kind === 'Midsem' || it.kind === 'Compre' || !it.start || !old.start || it.start === old.start)
    && (!it.title.trim() || name(it) === name(old))
}
export function whenText(e: Eval, now = nowParts()): string {
  const n = day(e.date) - day(now.date)
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 0 ? `${n} days` : `${-n} days ago`
}
export const timeText = (e: Eval) => {
  const t = (s: string) => clock(+s.slice(0, 2), +s.slice(3))
  return !e.start ? '' : e.end ? `${t(e.start)} to ${t(e.end)}` : t(e.start)
}
export const nameOf = (e: Eval) => (e.code ? `${e.code} ${e.title || e.kind.toLowerCase()}` : e.title || e.kind)

/** Only web links. Blocks things like javascript: that would run as code. */
export function safeUrl(s: string): string | null {
  const t = s.trim()
  if (!t) return ''
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`)
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') ? u.href : null
  } catch {
    return null
  }
}

/** Everything a saved or restored eval must satisfy. Null if it doesn't. */
export function cleanEval(x: any): Eval | null {
  const text = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : null)
  const time = (v: unknown) => (v === '' || (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)) ? (v as string) : null)
  const link = safeUrl(typeof x?.link === 'string' ? x.link : '')
  const seatLink = safeUrl(typeof x?.seatLink === 'string' ? x.seatLink : '')
  const f = { id: text(x?.id, 80), code: text(x?.code, 40), title: text(x?.title, 120), place: text(x?.place, 120), note: text(x?.note, 4000), start: time(x?.start), end: time(x?.end) }
  if (!f.id || Object.values(f).includes(null) || link === null || seatLink === null) return null
  if (!EVAL_KINDS.includes(x.kind) || !realDate(x.date)) return null
  const alerts = Array.isArray(x.alerts) ? OWN_ALERTS.map((a) => a[0]).filter((a) => x.alerts.includes(a)) : []
  return { ...(f as Record<keyof typeof f, string>), kind: x.kind, date: x.date, link, seatLink, alerts, ...(text(x.exam, 80) ? { exam: x.exam } : {}), ...(x.kind === 'Reminder' && x.done === true ? { done: true } : {}) }
}
export const realDate = (d: unknown): d is string => typeof d === 'string' && /^20\d\d-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d + 'T00:00Z')) && new Date(d + 'T00:00Z').toISOString().slice(0, 10) === d

// --- calendar ---------------------------------------------------------------
/** India has no daylight saving, so IST is always UTC+5:30. */
function utc(date: string, time: string, plus = 0) {
  return new Date(Date.parse(`${date}T${time}:00+05:30`) + plus * 60000).toISOString().replace(/[-:]|\.\d+/g, '')
}
const compact = (d: string) => d.replace(/-/g, '')
const nextDay = (d: string) => new Date(Date.parse(d + 'T00:00Z') + 86400000).toISOString().slice(0, 10)
const span = (e: Eval) => (e.start ? [utc(e.date, e.start), e.end > e.start ? utc(e.date, e.end) : utc(e.date, e.start, 60)] : [compact(e.date), compact(nextDay(e.date))]) as [string, string]
const about = (e: Eval) => [e.note, e.link && `Notice: ${e.link}`, e.seatLink && `Seating: ${e.seatLink}`].filter(Boolean).join('\n\n')

/** With no time set, "1 day before" means 8 PM the evening before, and "at the time" means 8 AM. Minutes before midnight. */
export const anyTime = (m: number) => (m >= 10080 ? 10080 - 1200 : m ? 240 : -480)

export function calendarFile(list: Eval[], stamp = new Date()): string {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&')
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ecosuckslmao//Evals//EN']
  for (const e of list) {
    const [a, b] = span(e)
    const d = e.start ? '' : ';VALUE=DATE'
    L.push('BEGIN:VEVENT', `UID:${esc(e.id)}@cg`, `DTSTAMP:${stamp.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART${d}:${a}`, `DTEND${d}:${b}`, `SUMMARY:${esc(nameOf(e))}`)
    if (e.place) L.push(`LOCATION:${esc(e.place)}`)
    if (about(e)) L.push(`DESCRIPTION:${esc(about(e))}`)
    const alerts = e.start ? e.alerts : [...new Set(e.alerts.map(anyTime))]
    for (const m of alerts) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(nameOf(e))}`, `TRIGGER:${m < 0 ? '' : '-'}PT${Math.abs(m)}M`, 'END:VALARM')
    L.push('END:VEVENT')
  }
  return [...L, 'END:VCALENDAR', ''].map(fold).join('\r\n')
}
/** The format allows 75 bytes a line. */
function fold(line: string) {
  const out: string[] = []
  let cur = ''
  let size = 0
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length
    if (size + n > 74) { out.push(cur); cur = ' '; size = 1 }
    cur += ch; size += n
  }
  return [...out, cur].join('\r\n')
}
export function googleLink(e: Eval) {
  const q = new URLSearchParams({ action: 'TEMPLATE', text: nameOf(e), dates: span(e).join('/'), details: about(e).slice(0, 1200), location: e.place })
  return `https://calendar.google.com/calendar/render?${q}`
}
