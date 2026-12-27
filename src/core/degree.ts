import { BRANCHES } from './branches'
import { codeKey, tally, type Tally } from './cgpa'
import { isLetter } from './grades'
import { semRank } from './semesters'
import type { Counts, Course } from './types'
import { usualBefore } from '../data/usual'

/**
 * How far someone is through their degree and a minor. Where a course counts comes from the bulletin's lists, and what the student
 * or their ERP sheet says wins. Nothing here looks at what a grade is, only whether the course was cleared, except a minor's GPA.
 */
export interface Need { courses: number; units: number }
/** What the student's own ERP sheet says the whole degree needs. Any kind it doesn't say comes from the bulletin. */
export type Needs = Partial<Record<'core' | 'del' | 'hel' | 'open', Need>>
/** What a student has chosen about their degree. */
export interface Plan { minor?: string; needs?: Needs }
/** From storage or a backup, less anything that isn't right. */
export function cleanPlan(x: any): Plan {
  const n = (v: unknown, max: number) => Number.isFinite(v) && (v as number) >= 0 && (v as number) <= max
  const needs = Object.fromEntries((['core', 'del', 'hel', 'open'] as const).filter((k) => n(x?.needs?.[k]?.courses, 100) && n(x.needs[k].units, 300)).map((k) => [k, { courses: x.needs[k].courses, units: x.needs[k].units }]))
  return { ...(typeof x?.minor === 'string' && x.minor && { minor: x.minor.slice(0, 60) }), ...(Object.keys(needs).length && { needs }) }
}
export interface Minor { id: string; name: string; courses: number; units: number; core: string[]; pools: { list: string[]; name?: string; min?: number }[]; /** branches that can't take it */ not?: string[] }
export interface Rules {
  equal: string[][]
  humanities: string[]
  branches: Record<string, { core: string[]; del: Need & { list: string[] } }>
  minors: Minor[]
}
export type Entry = [code: string, title: string, units: number | null]
export interface Who { be: string; msc: string; joined: number }

export type Kind = 'core' | 'del' | 'hel' | 'open' | 'ps'
/** Why a course counts where it does, for telling the student. */
export type Why = 'told' | 'core' | 'pair' | 'del' | 'hel' | 'delfull' | 'helfull' | 'projects' | 'open' | 'ps'
export interface Placed { course: Course; done: boolean; units: number; kind: Kind | 'none'; why: Why; /** for a pair, the one that filled the place */ other?: string }
/** A core course still to take. More than one code means any of them will do. */
export interface Slot { codes: string[]; title: string; units: number }
export interface Part { kind: Kind; need: Need; done: Need; now: Need; /** units still to take after this semester */ left: number; /** courses still to take after this semester */ more: number }
export interface Degree { parts: Part[]; placed: Placed[]; todo: Slot[]; total: number; done: number; now: number; left: number; /** discipline electives of each degree, for a dual one */ dels: { id: string; need: Need; have: Need }[] }

const GENERAL = ['MATH F211', 'ECON F211/MGTS F211', 'BITS F225']
const HUMANITIES: Need = { courses: 3, units: 8 }, OPEN: Need = { courses: 5, units: 15 }
/** Units of courses a first degree needs, before Practice School. */
const COURSEWORK = 129
const PS1 = 5, PS2 = 20, THESIS = 15
/** Projects that can count as discipline electives. */
const PROJECTS = 3
const FINAL = /^BITSF(41[23]|42[1-5]T?)$/
/** Courses with N in their number are audits, and count towards nothing. */
const AUDIT = /^[A-Z]+N\d/

const split = (entry: string) => entry.split('/').map(codeKey)
/** Whether the bulletin's rules cover them. The degree changed for people who joined in 2026, and its rules aren't out. */
export const covered = (who: Who) => !!(who.be || who.msc) && who.joined < 2026

export interface Attempt { course: Course; done: boolean }
/**
 * One attempt per course: the one they cleared, or else the one they're taking now. A past course with no grade yet counts as done,
 * the same as in the course list. Withdrawn and uncleared ones don't count, and neither does anything planned for later.
 */
export function attempts(courses: Course[], sem: string): Attempt[] {
  const best = new Map<string, Attempt>()
  for (const c of [...courses].sort((a, b) => semRank(a.sem) - semRank(b.sem))) {
    const g = c.grade, key = codeKey(c.code) || c.id
    if (g === 'NC' || g === 'W' || g === 'RC' || AUDIT.test(key) || semRank(c.sem) > semRank(sem)) continue
    const done = g !== 'I' && (g !== null || semRank(c.sem) < semRank(sem))
    if (done || !best.get(key)?.done) best.set(key, { course: c, done })
  }
  return [...best.values()]
}

/** Every core course of their degree, each as the codes that would do. */
export function coreOf(rules: Rules, who: Who): string[][] {
  const branches = [who.msc, who.be].filter(Boolean)
  const first = usualBefore(branches, who.joined, '2-1').flatMap((s) => s.codes.flatMap((c) => c.map((x) => [codeKey(x)])))
  const own = branches.flatMap((b) => rules.branches[b]?.core ?? []).map(split)
  // Where a branch's own core has Economics or Management, the general one is the other.
  const general = GENERAL.map((g) => split(g).filter((c, _, l) => l.length === 1 || !own.some((o) => o.includes(c))))
  const equal = rules.equal.map((l) => l.map(codeKey))
  const out: string[][] = []
  for (const slot of [...first, ...general, ...own]) {
    const all = [...new Set(slot.flatMap((c) => [c, ...(equal.find((l) => l.includes(c)) ?? [])]))]
    if (!out.some((o) => o.some((c) => all.includes(c)))) out.push(all)
  }
  return out
}

const add = (n: Need, units: number) => { n.courses += 1; n.units += units }
const full = (n: Need, need: Need) => n.courses >= need.courses && n.units >= need.units

export function degree(rules: Rules, who: Who, courses: Course[], sem: string, all: Map<string, Entry>, needs: Needs = {}): Degree {
  const branches = [who.msc, who.be].filter((b) => rules.branches[b])
  const slots = coreOf(rules, who).map((codes) => ({ codes, by: null as Placed | null }))
  const unitsOf = (key: string) => all.get(key)?.[2] ?? 0
  const placed: Placed[] = []
  const put = (a: Attempt, kind: Placed['kind'], why: Why, units = a.course.units, other?: string) => { const p: Placed = { ...a, units, kind, why, ...(other && { other }) }; placed.push(p); return p }

  const list = attempts(courses, sem).sort((a, b) => Number(b.done) - Number(a.done))
  const rest: Attempt[] = [], told: [Attempt, Counts][] = [], pairs = new Map<Attempt, string>()
  for (const a of list) {
    const key = codeKey(a.course.code), says = a.course.counts
    if (key === 'BITSF221' || FINAL.test(key)) { put(a, 'ps', 'ps'); continue }
    if (says && says !== 'core') { told.push([a, says]); continue }
    const slot = slots.find((s) => s.codes.includes(key))
    if (slot && !slot.by) slot.by = put(a, 'core', says ? 'told' : 'core', unitsOf(key) || a.course.units)
    else if (says) put(a, 'core', 'told')
    else { if (slot) pairs.set(a, slot.by!.course.title || slot.by!.course.code); rest.push(a) }
  }

  // Discipline electives, kept apart for each degree. The sheet gives one count for both.
  const own = needs.del ? [{ id: branches.join(''), need: needs.del, list: new Set(branches.flatMap((b) => rules.branches[b]!.del.list.map(codeKey))), like: branches }]
    : branches.map((b) => ({ id: b, need: { courses: rules.branches[b]!.del.courses, units: rules.branches[b]!.del.units }, list: new Set(rules.branches[b]!.del.list.map(codeKey)), like: [b] }))
  const dels = own.map((o) => ({ ...o, have: { courses: 0, units: 0 } }))
  const project = (key: string, b: string) => !!BRANCHES.find((x) => x[0] === b)?.[2].some((own) => new RegExp(`^${own}F(266|366|367|376|377|491)$`).test(key))
  const hums = new Set(rules.humanities.map(codeKey)), hel = { courses: 0, units: 0 }, helNeed = needs.hel ?? HUMANITIES
  let projects = 0

  for (const [a, says] of told) {
    if (says === 'none') { put(a, 'none', 'told'); continue }
    put(a, says as Kind, 'told')
    const key = codeKey(a.course.code)
    if (says === 'hel') add(hel, a.course.units)
    if (says === 'del') { const d = dels.find((d) => d.list.has(key) && !full(d.have, d.need)) ?? dels.find((d) => !full(d.have, d.need)) ?? dels[0]; if (d) add(d.have, a.course.units) }
  }
  const fits = (a: Attempt) => { const key = codeKey(a.course.code); return dels.filter((d) => d.list.has(key) || d.like.some((b) => project(key, b))) }
  // A course only one of two degrees can use goes first, so the other isn't left short.
  for (const a of rest.map((a) => [a, fits(a)] as const).sort((x, y) => Number(y[0].done) - Number(x[0].done) || (x[1].length || 9) - (y[1].length || 9))) {
    const [t, can] = a, key = codeKey(t.course.code), u = t.course.units
    const proj = can.length > 0 && branches.some((b) => project(key, b))
    const d = can.find((d) => !full(d.have, d.need))
    if (d && !(proj && projects >= PROJECTS)) { if (proj) projects++; add(d.have, u); put(t, 'del', 'del'); continue }
    if (!can.length && hums.has(key) && !full(hel, helNeed)) { add(hel, u); put(t, 'hel', 'hel'); continue }
    put(t, 'open', pairs.has(t) ? 'pair' : d ? 'projects' : can.length ? 'delfull' : hums.has(key) ? 'helfull' : 'open', u, pairs.get(t))
  }

  const todo = slots.filter((s) => !s.by).map((s): Slot => { const e = s.codes.map((c) => all.get(c)).find(Boolean); return { codes: s.codes.flatMap((c) => all.get(c)?.[0] ?? []), title: e?.[1] ?? s.codes[0]!, units: e?.[2] ?? 0 } })
  const core: Need = needs.core ?? { courses: slots.length, units: slots.reduce((n, s) => n + (s.by?.units ?? unitsOf(s.codes.find((c) => all.has(c)) ?? '')), 0) }
  const del = dels.reduce((n, d) => ({ courses: n.courses + d.need.courses, units: n.units + d.need.units }), { courses: 0, units: 0 })
  // In a dual degree, each one's courses are the other's open electives.
  const spare = COURSEWORK - core.units - del.units - helNeed.units
  const open: Need = needs.open ?? (branches.length > 1 ? { courses: 0, units: 0 } : { courses: OPEN.courses, units: Math.max(OPEN.units, spare) })

  // Practice School I and II, or a thesis instead. A dual degree has a last semester of each.
  const ps = placed.filter((p) => p.kind === 'ps'), finals = ps.filter((p) => FINAL.test(codeKey(p.course.code))), times = branches.length > 1 ? 2 : 1
  const has1 = ps.some((p) => codeKey(p.course.code) === 'BITSF221')
  const least = (p: Placed) => (/^BITSF41/.test(codeKey(p.course.code)) ? p.units || PS2 : Math.max(THESIS, p.units))
  const by = finals.slice(0, times), thesis = by.length === times && !by.some((p) => /^BITSF41/.test(codeKey(p.course.code)))
  const psNeed: Need = { courses: times + (has1 || !thesis ? 1 : 0), units: (has1 || !thesis ? PS1 : 0) + by.reduce((n, p) => n + least(p), 0) + PS2 * (times - by.length) }

  const part = (kind: Kind, need: Need): Part => {
    const sum = (done: boolean) => placed.filter((p) => p.kind === kind && p.done === done).reduce((n, p) => ({ courses: n.courses + 1, units: n.units + p.units }), { courses: 0, units: 0 })
    const d = sum(true), n = sum(false)
    const done = Math.min(d.units, need.units), now = Math.min(n.units, need.units - done)
    return { kind, need, done: { ...d, units: done }, now: { ...n, units: now }, left: need.units - done - now, more: Math.max(0, need.courses - d.courses - n.courses) }
  }
  const parts = [part('core', core), part('del', del), part('hel', helNeed), part('open', open), part('ps', psNeed)]
  const total = parts.reduce((n, p) => n + p.need.units, 0), done = parts.reduce((n, p) => n + p.done.units, 0), now = parts.reduce((n, p) => n + p.now.units, 0)
  return { parts, placed, todo, total, done, now, left: total - done - now, dels: dels.map(({ id, need, have }) => ({ id, need, have })) }
}

/** One course of a minor. `by` is the attempt that fills it. */
export interface MinorSlot extends Slot { by: Attempt | null }
export interface MinorState {
  core: MinorSlot[]
  pools: { name: string; /** at least this many from this group, or 0 */ min: number; slots: MinorSlot[] }[]
  /** electives it needs, over all the groups */
  electives: number
  taken: number
  done: number
  now: number
  left: number
  /** courses still to take after this semester */
  more: number
  /** over the real grades that are in */
  gpa: Tally
  /** courses that are in the degree's core too. Only two can count for both. */
  shared: number
}
export const MIN_GPA = 4.5, SHARE = 2
export const minorsFor = (rules: Rules, who: Who) => rules.minors.filter((m) => !m.not?.some((b) => b === who.be || b === who.msc))

/** `core` is the keys of the courses that fill their degree's core. */
export function minorOf(m: Minor, list: Attempt[], core: Set<string>, all: Map<string, Entry>): MinorState {
  const by = new Map(list.map((a) => [codeKey(a.course.code), a]))
  const slot = (entry: string): MinorSlot => {
    const codes = split(entry), key = codes.find((c) => by.get(c)?.done) ?? codes.find((c) => by.has(c)), e = all.get(key ?? codes[0]!)
    return { codes: codes.map((c) => all.get(c)?.[0] ?? c), title: e?.[1] ?? entry, units: e?.[2] ?? 0, by: key ? by.get(key)! : null }
  }
  const cores = m.core.map(slot), pools = m.pools.map((p) => ({ name: p.name ?? '', min: p.min ?? 0, slots: p.list.map(slot) }))
  const electives = m.courses - cores.length
  const have = [...cores, ...pools.flatMap((p) => p.slots)].filter((s) => s.by)
  const units = (done: boolean) => have.filter((s) => s.by!.done === done).reduce((n, s) => n + s.by!.course.units, 0)
  const done = Math.min(m.units, units(true)), now = Math.min(m.units - done, units(false))
  const chosen = pools.reduce((n, p) => n + p.slots.filter((s) => s.by).length, 0)
  const short = pools.reduce((n, p) => n + Math.max(0, p.min - p.slots.filter((s) => s.by).length), 0)
  const more = cores.filter((s) => !s.by).length + Math.max(short, electives - chosen, 0)
  // Humanities aren't part of the core, so they can count for both without using this up.
  return { core: cores, pools, electives, taken: have.length, done, now, left: m.units - done - now, more, gpa: tally(have.flatMap((s) => (isLetter(s.by!.course.grade) ? [s.by!.course] : []))), shared: have.filter((s) => core.has(codeKey(s.by!.course.code))).length }
}
