import type { Offering } from '../core/timetable'
import { loadTimetable } from './timetable'

/** The timetable, loaded once as the app opens so that Home is complete the first time it's drawn. */
class Term {
  /** False until it has loaded, or failed to. */
  ready = $state(false)
  failed = $state(false)
  /** "2026-27, second semester" */
  name = $state('')
  /** the last day it covers */
  until = $state('')
  sample = $state(false)
  find = $state.raw<(code: string) => Offering | undefined>(() => undefined)
  constructor() {
    loadTimetable().then((t) => { this.name = t.term; this.until = t.until; this.sample = t.sample; this.find = t.find }, () => (this.failed = true)).finally(() => (this.ready = true))
  }
}
export const term = new Term()
