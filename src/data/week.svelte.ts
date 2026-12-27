import type { Source } from '../core/calendar'
import { codeKey } from '../core/cgpa'
import { allEvals, nowParts } from '../core/evals'
import { fit } from '../core/moves'
import { withShared } from '../core/shared'
import { undecided, week, type Offering, type Taken } from '../core/timetable'
import { taking } from '../core/taking'
import { store } from './store.svelte'
import { loadTimetable } from './timetable'

/** This semester's classes and evals, and the time, for the calendar and everything that opens from it. */
class Week {
  now = $state.raw(nowParts())
  term = $state('')
  until = $state('')
  /** every course in the timetable, for people who post for courses they don't take */
  codes = $state.raw<string[]>([])
  /** the classes are made up, for trying the app */
  sample = $state(false)
  /** the timetable didn't load */
  failed = $state(false)
  #find = $state.raw<(c: string) => Offering | undefined>(() => undefined)
  #offered = $derived(store.courses.filter((c) => c.sem === store.sem && taking(c))
    .flatMap((c): Taken[] => { const o = this.#find(c.code); return o ? [{ id: c.id, code: c.code, offering: o, picks: c.picks ?? {} }] : [] }))
  taken = $derived(this.#offered.filter((t) => t.offering.s.length))
  /** Courses that still need a section picked. */
  open = $derived(this.taken.filter((t) => undecided(t.offering, t.picks).length))
  blocks = $derived(week(this.taken))
  moves = $derived(fit(store.moves, this.blocks, store.sem))
  evals = $derived(allEvals(withShared(store.evals, store.shared, store.codes), this.#offered))
  /** Everything but the switches. */
  source = $derived<Omit<Source, 'shown'>>({ blocks: this.blocks, moves: this.moves, evals: this.evals, until: this.until, off: (d) => store.noClasses(d) })

  /** Everything on for one course, theirs or not. People can post for courses they don't take. */
  evalsOf(code: string) {
    const o = this.#find(code)
    return allEvals(withShared(store.evals, store.shared, [code]), o ? [{ id: code, code, offering: o, picks: {} }] : []).filter((e) => codeKey(e.code) === codeKey(code))
  }

  constructor() {
    loadTimetable().then((t) => { this.term = t.term; this.until = t.until; this.sample = t.sample; this.codes = t.codes; this.#find = t.find }, () => (this.failed = true))
    setInterval(() => { const n = nowParts(); if (n.time !== this.now.time || n.date !== this.now.date) this.now = n }, 5000)
  }
  titleOf(code: string) { return store.courses.findLast((c) => codeKey(c.code) === codeKey(code))?.title || this.#find(code)?.t || code }
}
export const cal = new Week()
