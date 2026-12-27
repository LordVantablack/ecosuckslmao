import { codeKey } from '../core/cgpa'
import { attempts, covered, degree, minorOf, minorsFor, type Entry, type Kind, type Minor, type Rules, type Who } from '../core/degree'
import { joinedFor } from '../core/setup'
import { loadCatalog } from './catalog'
import { loadRules } from './degree'
import { store } from './store.svelte'

export const KINDS: Record<Kind, string> = { core: 'Core courses', del: 'Discipline electives', hel: 'Humanities electives', open: 'Open electives', ps: 'Practice School' }

/** The student's degree and minor, worked out again whenever their courses change. */
class DegreeNow {
  #rules = $state.raw<Rules | null>(null)
  #all = $state.raw(new Map<string, Entry>())
  /** The lists couldn't be loaded, which only happens offline before the first time. */
  failed = $state(false)
  load() {
    this.failed = false
    Promise.all([loadRules(), loadCatalog()]).then(([r, l]) => { this.#all = new Map(l.map((e) => [codeKey(e[0]), e])); this.#rules = r }, () => (this.failed = true))
  }
  get who(): Who { const { be, msc, joined } = store.profile; return { be, msc, joined: joined || joinedFor(Number(store.sem.replace('S', '')[0]), new Date()) } }
  attempts = $derived(attempts(store.courses, store.sem))
  now = $derived(this.#rules && covered(this.who) ? degree(this.#rules, this.who, store.courses, store.sem, this.#all, store.plan.needs) : null)
  #core = $derived(new Set(this.now?.placed.filter((p) => p.kind === 'core').map((p) => codeKey(p.course.code))))
  minors = $derived(this.#rules ? minorsFor(this.#rules, this.who) : [])
  minor = $derived(this.minors.find((m) => m.id === store.plan.minor) ?? null)
  of(m: Minor) { return minorOf(m, this.attempts, this.#core, this.#all) }
  /** Where the app would put a course if nobody had said. */
  usual(code: string) {
    const key = codeKey(code)
    const list = store.courses.map((c) => (codeKey(c.code) === key ? { ...c, counts: undefined } : c))
    return this.#rules && degree(this.#rules, this.who, list, store.sem, this.#all, store.plan.needs).placed.find((p) => codeKey(p.course.code) === key)
  }
  /** Discipline electives they could still take, for each of their degrees. Or humanities ones. */
  choices(kind: 'del' | 'hel'): { id: string; list: Entry[] }[] {
    const r = this.#rules
    if (!r) return []
    const have = new Set(this.attempts.map((a) => codeKey(a.course.code)))
    const pick = (l: string[]) => l.flatMap((c) => { const e = this.#all.get(codeKey(c)); return e && !have.has(e[0].replace(/\s/g, '')) ? [e] : [] })
    if (kind === 'hel') return [{ id: '', list: pick(r.humanities) }]
    return [this.who.msc, this.who.be].filter((b) => r.branches[b]).map((b) => ({ id: b, list: pick(r.branches[b]!.del.list) }))
  }
}
export const mine = new DegreeNow()
