import { codeKey } from '../core/cgpa'
import { allEvals, isPast, type Eval } from '../core/evals'
import { withShared } from '../core/shared'
import type { Offering, Taken } from '../core/timetable'
import type { Course } from '../core/types'
import { currentSem } from '../core/planner'
import { store } from './store.svelte'
import { loadTimetable } from './timetable'

/** What's showing in Academics. Kept while the app is open, so coming back finds it as it was. */
class Academics {
  part = $state<'cgpa' | 'marks' | 'target' | 'degree'>('cgpa')
  /** The semester CGPA shows. Looking at an old one doesn't change which one is current. */
  #seen = $state<string | null>(null)
  /** The semester Marks shows. Separate from CGPA's, so looking at old grades doesn't hide this semester's marks. */
  #marking = $state<string | null>(null)
  /** Whether Target looks past this semester. */
  beyond = $state(false)
  #find = $state.raw<(c: string) => Offering | undefined>(() => undefined)

  get seen() { return this.#seen ?? store.sem }
  set seen(s: string) { this.#seen = s === store.sem ? null : s }
  get marking() { return this.#marking ?? store.sem }
  set marking(s: string) { this.#marking = s === store.sem ? null : s }
  /** The semester Target plans, whichever one CGPA is showing. */
  get planned() { return store.courses.some((c) => c.sem === store.sem) ? store.sem : currentSem(store.courses) ?? store.sem }
  /** The exam dates in the timetable. */
  load() { loadTimetable().then((t) => { this.#find = t.find }, () => {}) }
  #evals(courses: Course[]): Eval[] {
    const taken = courses.flatMap((c): Taken[] => { const o = this.#find(c.code); return o ? [{ id: c.id, code: c.code, offering: o, picks: c.picks ?? {} }] : [] })
    const codes = new Set(courses.map((c) => codeKey(c.code)))
    return allEvals(withShared(store.evals, store.shared, courses.map((c) => c.code).filter(Boolean)), taken).filter((e) => e.code && codes.has(codeKey(e.code)) && e.kind !== 'Reminder')
  }
  /** This semester's evals that are still to come, soonest first. Reminders aren't evals. */
  coming(courses: Course[]): Eval[] { return this.#evals(courses).filter((e) => !isPast(e)) }
  /** Whether this semester's last compre is over, so the next grades people type are real ones. */
  finished(courses: Course[]): boolean {
    const compres = this.#evals(courses).filter((e) => e.kind === 'Compre')
    return compres.length > 0 && compres.every((e) => isPast(e))
  }
}
export const academics = new Academics()
