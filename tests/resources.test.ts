import { expect, it } from 'vitest'
import { inBranch, branchesOf } from '../src/core/branches'
import { cleanDetails, cleanLink, findResources, guess, label, linkKey, pdfProblem, sketch, spaced, termsOf, whenOf, type Resource } from '../src/core/resources'

const now = new Date(2026, 11, 26)
const key = (s: string) => linkKey(cleanLink(s)!)
const bytes = (s: string) => new TextEncoder().encode(s)

it('treats different addresses for one thing as the same link', () => {
  const id = '1AbCdEfGhIjKlMnOpQrStUv'
  for (const s of [`https://drive.google.com/file/d/${id}/view?usp=sharing`, `drive.google.com/open?id=${id}`, `https://drive.google.com/uc?export=download&id=${id}`]) expect(key(s)).toBe(`google:${id}`)
  expect(key(`https://docs.google.com/document/u/1/d/${id}/edit#gid=0`)).toBe(`google:${id}`)
  for (const s of ['https://youtu.be/abc123?si=xyz', 'https://m.youtube.com/watch?v=abc123&t=5', 'https://www.youtube.com/shorts/abc123']) expect(key(s)).toBe('youtube:abc123')
  expect(key('https://youtube.com/watch?v=abc123')).not.toBe(key('https://youtube.com/watch?v=abc124'))
  expect(key('http://www.site.com/a/?utm_source=x&b=2&a=1')).toBe(key('https://site.com/a?a=1&b=2'))
  expect(key('https://site.com/?p=1')).not.toBe(key('https://site.com/?p=2'))
})
it('refuses links that aren’t ordinary web pages', () => {
  for (const s of ['javascript:alert(1)', 'file:///etc/passwd', 'https://localhost/x', 'https://127.0.0.1/x', 'https://google.com@evil.com/', 'https://a.com:8080/', '', 'hello', 'data:text/html,x', 5]) expect(cleanLink(s), String(s)).toBeNull()
})
it('refuses files that only pretend to be PDFs', () => {
  expect(pdfProblem(bytes('%PDF-1.7\nhello\n%%EOF\n'))).toBe('')
  expect(pdfProblem(bytes('PK\x03\x04 zip'))).toMatch(/isn’t a PDF/)
  expect(pdfProblem(bytes(' %PDF-1.7\n%%EOF'))).toMatch(/isn’t a PDF/)
  expect(pdfProblem(bytes('%PDF-1.7\nhalf of'))).toMatch(/cut off/)
  expect(pdfProblem(bytes('%PDF-1.7\n%%EOF\nPK\x05\x06' + '\0'.repeat(18)))).toMatch(/zip/)
  const inside = (x: string) => pdfProblem(bytes(`%PDF-1.7\n<< ${x} >>\n%%EOF`))
  expect(inside('/S /JavaScript /JS (x)')).toMatch(/script/)
  expect(inside('/S/J#61vaScript')).toMatch(/script/)
  expect(inside('/#4aavaScript 5 0 R')).toMatch(/script/)
  expect(inside('/S /Launch')).toMatch(/other programs/)
  expect(inside('/Names << /EmbeddedFiles 3 0 R >>')).toMatch(/packed inside/)
  expect(inside('/Launches /JavaScripted /Type /Link /S /URI /E /J /#')).toBe('')
  expect(pdfProblem(new Uint8Array(11e6))).toMatch(/10 MB/)
})
it('asks for the same details every time', () => {
  const ok = { courses: ['cs f213', 'CSF213'], kind: 'paper', exam: 'Midsem', year: 2025, sem: 1, title: '' }
  const d = cleanDetails(ok, now)
  expect(d).toMatchObject({ courses: ['CSF213'] })
  expect(typeof d !== 'string' && `${label(d)}, ${whenOf(d)}`).toBe('Midsem paper, 2025-26 Sem 1')
  for (const [bad, why] of [[{ courses: [] }, /course/], [{ courses: ['LOL'] }, /course/], [{ kind: 'x' }, /what this is/], [{ exam: '' }, /exam/], [{ year: 2030 }, /year/], [{ sem: undefined }, /semester/], [{ kind: 'notes' }, /name/]] as const)
    expect(cleanDetails({ ...ok, ...bad }, now)).toMatch(why)
})
it('reads details from file names and first pages', () => {
  expect(guess('CS F213 midsem 2023-24 sem 2.pdf', now)).toEqual({ courses: ['CSF213'], kind: 'paper', exam: 'Midsem', year: 2023, sem: 2 })
  expect(guess('MATH_F211_Handout_2024.pdf', now)).toEqual({ courses: ['MATHF211'], kind: 'handout', year: 2024 })
  expect(guess('scan0001.pdf', now)).toEqual({})
  expect(guess('FIRST SEMESTER 2025-2026 Course Handout Part II Course No. : ECON F211 Room LT A101', now)).toMatchObject({ courses: ['ECONF211'], kind: 'handout', year: 2025, sem: 1 })
  expect(guess('BITS Pilani K K Birla Goa Campus II Semester 2024-25 EEE F111 Mid-Semester Test', now)).toEqual({ courses: ['EEEF111'], kind: 'paper', exam: 'Midsem', year: 2024, sem: 2 })
  expect(guess('IN B101 with CS F213', now, (k) => k === 'CSF213').courses).toEqual(['CSF213'])
})
it('notices a re-saved copy by its text, but not another year’s paper', () => {
  const words = 'binary search tree heap graph prove runtime array node edge weight path cycle sort merge quick hash table probe chain amortised bound recursion master theorem stack queue list pointer insert delete find'.split(' ')
  const doc = (seed: number, n = 400) => Array.from({ length: n }, (_, i) => words[(i * i * seed + i * 7 + seed) % words.length]).join(' ')
  const same = (a: string, b: string) => { const [x, y] = [sketch(a)!, sketch(b)!]; return x.filter((n) => y.includes(n)).length }
  expect(same(doc(3), 'Scanned by CamScanner ' + doc(3))).toBeGreaterThanOrEqual(12)
  expect(same(doc(3), doc(5))).toBeLessThan(6)
  expect(sketch('too short')).toBeNull()
  expect(termsOf('The heap heap Dijkstra with your marks <b>')).toBe('heap dijkstra')
})
it('finds by contents, code, course name, kind and year, within a branch', () => {
  const r = (id: string, courses: string[], kind: any, year: number, x = {}): Resource => ({ id, version: 1, courses, kind, exam: kind === 'paper' ? 'Midsem' : '', year, sem: 1, title: '', at: Number(id), ...x })
  const all = [r('1', ['CSF213'], 'paper', 2024, { terms: 'dijkstra heap' }), r('2', ['MATHF211'], 'handout', 2025), r('3', ['ECONF211', 'MGTSF211'], 'notes', 2023, { title: 'Elasticity' })]
  const title = (k: string) => ({ CSF213: 'Object Oriented Programming', MATHF211: 'Mathematics III' })[k] ?? ''
  const ids = (f: any) => findResources(all, f, title).map((x) => x.id).join()
  expect(ids({ q: 'dijkstra' })).toBe('1')
  expect(ids({ q: 'cs f213' })).toBe('1')
  expect(ids({ q: 'object midsem 2024' })).toBe('1')
  expect(ids({ q: 'mgts elastic' })).toBe('3')
  expect(ids({ q: 'handout mathematics' })).toBe('2')
  expect(ids({ kind: 'paper', year: 2025 })).toBe('')
  expect(ids({ course: (c: string) => inBranch(c, 'A7'), sort: 'year' })).toBe('2,1,3')
  expect(ids({ sort: 'course' })).toBe('1,3,2')
})
it('files courses under the branches that take them', () => {
  expect(inBranch('CSF213', 'A7')).toBe(true)
  expect(inBranch('CSF213', 'A1')).toBe(false)
  expect(inBranch('MATHF211', 'A7', '2')).toBe(true)
  expect(inBranch('MATHF211', 'A7', '3')).toBe(false)
  expect(inBranch('CSF469', 'A7')).toBe(true) // an elective
  expect(inBranch('MATHF111', 'A7', '1')).toBe(true) // first-years all take the same
  expect(inBranch('ECEF311', 'AC')).toBe(false)
  expect(branchesOf('MATHF211').length).toBeGreaterThan(8)
  expect([spaced('CSF213'), spaced('BITSF110'), spaced('INSTRF211')]).toEqual(['CS F213', 'BITS F110', 'INSTR F211'])
})

it('checks a full-size file quickly enough for the free plan', () => {
  const b = new Uint8Array(10e6)
  for (let i = 0; i < b.length; i += 65536) crypto.getRandomValues(b.subarray(i, i + 65536))
  b.set(bytes('%PDF-')); b.set(bytes('%%EOF'), b.length - 5)
  let best = Infinity
  for (let i = 0; i < 8; i++) { const t = performance.now(); expect(pdfProblem(b)).toBe(''); best = Math.min(best, performance.now() - t) }
  console.log('10 MB scan', best.toFixed(1), 'ms')
  expect(best).toBeLessThan(50)
})
it('takes a course code as that course, not as letters to look for', () => {
  const r = (id: string, course: string, title: string): Resource => ({ id, version: 1, courses: [course], kind: 'notes', exam: '', year: 2025, sem: 1, title, at: 0 })
  const all = [r('a', 'CSF213', 'Classes'), r('b', 'PHYF213', 'Optics')]
  expect(findResources(all, { q: 'cs f213' }, () => '').map((x) => x.id)).toEqual(['a'])
  expect(findResources(all, { q: 'optics f213' }, () => '').map((x) => x.id)).toEqual(['b'])
})
