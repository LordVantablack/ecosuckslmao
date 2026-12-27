import { describe, expect, it } from 'vitest'
import catalog from '../src/data/catalog.json'
import raw from '../src/data/degree.json'
import { attempts, cleanPlan, coreOf, covered, degree, minorOf, minorsFor, type Entry, type Kind, type Rules } from '../src/core/degree'
import { codeKey } from '../src/core/cgpa'
import { pastCourses } from '../src/core/setup'
import type { Course } from '../src/core/types'

const rules = raw as unknown as Rules
const all = new Map((catalog as Entry[]).map((e) => [codeKey(e[0]), e]))
const cs = { be: 'A7', msc: '', joined: 2024 }
let n = 0
const c = (code: string, sem: string, more: Partial<Course> = {}): Course => ({ id: String(++n), code, title: all.get(codeKey(code))?.[1] ?? code, units: all.get(codeKey(code))?.[2] ?? 3, sem, grade: 'A', order: n, ...more })
const run = (l: Course[], sem = '3-1', who = cs, needs = {}) => degree(rules, who, l, sem, all, needs)
const part = (d: ReturnType<typeof run>, k: Kind) => d.parts.find((p) => p.kind === k)!
const where = (d: ReturnType<typeof run>, code: string) => { const p = d.placed.find((p) => codeKey(p.course.code) === codeKey(code)); return p && [p.kind, p.why] }

describe('the lists', () => {
  it('has a name and units for every course', () => {
    const used = [...rules.humanities, ...Object.values(rules.branches).flatMap((b) => [...b.core, ...b.del.list]), ...rules.minors.flatMap((m) => [...m.core, ...m.pools.flatMap((p) => p.list)])].flatMap((e) => e.split('/'))
    expect(used.filter((x) => !all.has(codeKey(x)))).toEqual([])
    const needed = [...rules.humanities, ...Object.values(rules.branches).flatMap((b) => b.core), ...rules.minors.flatMap((m) => [...m.core, ...m.pools.flatMap((p) => p.list)])].flatMap((e) => e.split('/'))
    expect(needed.filter((x) => !all.get(codeKey(x))![2])).toEqual([])
  })
  it('adds up to the discipline core the bulletin prints for each branch', () => {
    const got = Object.fromEntries(Object.entries(rules.branches).map(([k, b]) => [k, [b.core.length, b.core.reduce((n, s) => n + all.get(codeKey(s.split('/')[0]!))![2]!, 0)]]))
    // Its total for A3 is 47 or 48, depending on which optimisation course.
    expect(got).toEqual({ A1: [15, 45], A3: [14, 48], A4: [16, 48], A7: [14, 48], A8: [14, 48], AA: [14, 48], AC: [14, 48], AD: [15, 48], AJ: [16, 48], B1: [14, 44], B2: [15, 47], B3: [14, 42], B4: [14, 42], B5: [15, 45], B7: [14, 44] })
  })
  it('never lists a core course as an elective too', () => {
    for (const b of Object.values(rules.branches)) { const core = b.core.flatMap((s) => s.split('/')); expect(b.del.list.filter((x) => core.includes(x))).toEqual([]) }
  })
  it('gives each minor enough to choose from', () => {
    expect(rules.minors).toHaveLength(23)
    for (const m of rules.minors) expect(m.pools.reduce((n, p) => n + p.list.length, 0)).toBeGreaterThanOrEqual(m.courses - m.core.length)
  })
})

describe('degree', () => {
  it('needs 154 units for Computer Science, whichever first year', () => {
    for (const joined of [2023, 2025]) expect(run([], '1-1', { ...cs, joined })).toMatchObject({ total: 154, left: 154 })
    expect(run([], '1-1').parts.map((p) => [p.kind, p.need.courses, p.need.units])).toEqual([['core', 32, 94], ['del', 4, 12], ['hel', 3, 8], ['open', 5, 15], ['ps', 2, 25]])
  })
  it('never asks for fewer than 154 units, or a dual degree for a core course twice', () => {
    for (const b of Object.keys(rules.branches)) expect(run([], '1-1', { be: b[0] === 'A' ? b : '', msc: b[0] === 'B' ? b : '', joined: 2024 }).total).toBeGreaterThanOrEqual(154)
    const both = coreOf(rules, { be: 'A3', msc: 'B5', joined: 2024 })
    expect(both.filter((s) => s.includes('PHYF212'))).toHaveLength(1)
    expect(both.filter((s) => s.includes('EEEF212'))).toHaveLength(1)
    const d = run([], '1-1', { be: 'A7', msc: 'B3', joined: 2024 })
    expect(part(d, 'open').need.units).toBe(0)
    expect(part(d, 'ps').need).toEqual({ courses: 3, units: 45 })
    expect(part(d, 'del').need).toEqual({ courses: 10, units: 30 })
  })
  it('counts everything the app fills in as core, or Practice School', () => {
    for (const joined of [2023, 2025]) {
      const past = pastCourses('A7', '', joined, '3-1', catalog as Entry[], () => false).map((p) => c(p.code, p.sem, { units: p.units, grade: null }))
      const d = run(past, '3-1', { ...cs, joined })
      expect(d.placed.filter((p) => p.kind !== 'core').map((p) => p.course.code)).toEqual(['BITS F221'])
      expect(d.todo.some((s) => /^(CS F[45]|MATH)/.test(s.codes[0]!))).toBe(false)
    }
  })
  it('splits what’s done from this semester, and leaves out what’s planned, dropped or not cleared', () => {
    const d = run([c('CS F211', '2-2'), c('CS F303', '3-1', { grade: null }), c('CS F372', '3-2', { grade: null }), c('CS F342', '3-1', { grade: 'W' }), c('CS F212', '2-2', { grade: 'NC' })])
    expect(part(d, 'core')).toMatchObject({ done: { courses: 1, units: 4 }, now: { courses: 1, units: 4 }, left: 86, more: 30 })
  })
  it('counts a repeated course once', () => {
    expect(attempts([c('CS F211', '2-2', { grade: 'NC' }), c('CS F211', '3-1', { grade: null })], '3-1')).toMatchObject([{ done: false }])
    expect(attempts([c('CS F211', '2-2', { grade: 'E' }), c('csf211', '3-1', { grade: null })], '3-1')).toMatchObject([{ done: true }])
  })
  it('makes the second of Economics and Management an open elective, and says why', () => {
    const d = run([c('MGTS F211', '2-1'), c('ECON F211', '2-2')])
    expect(where(d, 'MGTS F211')).toEqual(['core', 'core'])
    expect(where(d, 'ECON F211')).toEqual(['open', 'pair'])
    expect(d.placed.at(-1)!.other).toBe(all.get('MGTSF211')![1])
    // An Economics student needs both.
    expect(where(run([c('MGTS F211', '2-1'), c('ECON F211', '2-2')], '3-1', { be: '', msc: 'B3', joined: 2024 }), 'MGTS F211')).toEqual(['core', 'core'])
  })
  it('moves extra electives to open ones', () => {
    const d = run([...['HSS F222', 'HSS F227', 'HSS F228', 'HSS F342'].map((x) => c(x, '2-1')), ...['CS F320', 'CS F407', 'CS F415', 'CS F425', 'CS F429'].map((x) => c(x, '2-2'))])
    expect(part(d, 'hel')).toMatchObject({ done: { courses: 3, units: 8 }, left: 0 })
    expect(part(d, 'del')).toMatchObject({ done: { courses: 4, units: 12 }, left: 0 })
    expect(part(d, 'open').done).toEqual({ courses: 2, units: 6 })
    expect(d.placed.filter((p) => p.kind === 'open').map((p) => p.why).sort()).toEqual(['delfull', 'helfull'])
  })
  it('counts three projects as discipline electives, and only the student’s own branch’s', () => {
    const d = run(['CS F266', 'CS F366', 'CS F367', 'CS F376', 'ME F266'].map((x) => c(x, '2-1')))
    expect(d.placed.map((p) => p.why)).toEqual(['del', 'del', 'del', 'projects', 'open'])
  })
  it('does what the student or their sheet says', () => {
    const d = run([c('HSS F222', '2-1', { counts: 'none' }), c('CS F320', '2-1', { counts: 'open' }), c('ME F266', '2-1', { counts: 'del' })])
    expect(d.placed.map((p) => p.kind)).toEqual(['none', 'open', 'del'])
    expect(d.done).toBe(6)
    expect(run([], '3-1', cs, { hel: { courses: 4, units: 12 } }).parts[2]!.need).toEqual({ courses: 4, units: 12 })
  })
  it('takes a thesis instead of Practice School', () => {
    expect(part(run([c('BITS F221', 'S2'), c('BITS F412', '4-2')], '5-1'), 'ps')).toMatchObject({ left: 0, more: 0 })
    expect(part(run([c('BITS F421T', '4-2')], '5-1'), 'ps')).toMatchObject({ need: { courses: 1, units: 16 }, left: 0, more: 0 })
    expect(part(run([c('BITS F424T', '4-2')], '5-1'), 'ps').left).toBe(6)
  })
  it('fills each half of a dual degree', () => {
    const d = run(['CS F320', 'CS F407', 'CS F415', 'CS F425', 'CS F429'].map((x) => c(x, '2-2')), '4-1', { be: 'A7', msc: 'B3', joined: 2024 })
    expect(d.dels.map((x) => [x.id, x.have.courses])).toEqual([['B3', 0], ['A7', 4]])
    expect(part(d, 'del').left).toBe(18)
  })
  it('has no rules for people who joined in 2026, or with no branch', () => {
    expect([covered(cs), covered({ ...cs, joined: 2026 }), covered({ be: '', msc: '', joined: 2024 })]).toEqual([true, false, false])
  })
})

describe('minors', () => {
  const m = rules.minors.find((m) => m.id === 'management')!
  const of = (l: Course[], sem = '3-1', minor = m) => minorOf(minor, attempts(l, sem), new Set(run(l, sem).placed.filter((p) => p.kind === 'core').map((p) => codeKey(p.course.code))), all)
  it('says what’s left, the GPA and what’s shared with the degree', () => {
    expect(of([c('MGTS F211', '2-1', { grade: 'B' })])).toMatchObject({ taken: 1, done: 3, now: 0, left: 12, more: 4, electives: 2, shared: 1, gpa: { points: 24, units: 3 } })
    // Only counts for both when it's the one that fills the core.
    expect(of([c('ECON F211', '2-1'), c('MGTS F211', '2-2')]).shared).toBe(0)
  })
  it('doesn’t count a grade the student only expects', () => {
    expect(of([c('MGTS F211', '2-1', { grade: null, expected: 'A', guess: true })]).gpa.units).toBe(0)
  })
  it('needs enough from each group', () => {
    const bio = rules.minors.find((m) => m.id === 'biomedical-engineering')!
    expect(of([c('BITS F418', '2-1'), c('PHA F214', '2-1'), ...['BITS F415', 'BITS F417', 'CS F320'].map((x) => c(x, '2-2'))], '3-1', bio)).toMatchObject({ left: 0, more: 1 })
  })
  it('leaves out minors a branch can’t take', () => {
    expect(minorsFor(rules, cs)).toHaveLength(22)
  })
})

it('keeps only a plan that makes sense', () => {
  expect(cleanPlan({ minor: 'finance', needs: { hel: { courses: 3, units: 8 }, del: { courses: 'x', units: 1 } }, cgpa: 9 })).toEqual({ minor: 'finance', needs: { hel: { courses: 3, units: 8 } } })
  expect(cleanPlan(null)).toEqual({})
})
