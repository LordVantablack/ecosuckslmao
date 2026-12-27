import { hasScores } from '../core/marks'
import type { Course } from '../core/types'
import { makeBackup } from './backup'
import { saveText } from './save'
import { db, store } from './store.svelte'

const MONTH = 30 * 86400_000
/** Changes when a final grade does. Marks change every week, so they're only counted by the month. */
const gradesOf = (l: Course[]) => l.filter((c) => c.grade).map((c) => `${c.sem} ${c.code} ${c.grade}`).sort().join('|')

interface Last { grades: string; at: number }
/** Whether their grades are in a file somewhere besides this device. Kept on the device, and says nothing about the grades to anyone else. */
class Saved {
  #last = $state.raw<Last | null>(null)
  #ready = $state(false)
  constructor() {
    db.settings.get('gradesFile').then((r) => { if (r) this.#last = r.value as Last; this.#ready = true }, () => {})
  }
  /** There's something to lose that no file has. */
  needed = $derived.by(() => {
    if (!this.#ready || !store.courses.some((c) => c.grade || hasScores(c.marks))) return false
    if (!this.#last || this.#last.grades !== gradesOf(store.courses)) return true
    return store.courses.some((c) => hasScores(c.marks)) && Date.now() - this.#last.at > MONTH
  })
  /** The grades here are now in a file too. */
  mark() {
    this.#last = { grades: gradesOf(store.courses), at: Date.now() }
    db.settings.put({ key: 'gradesFile', value: this.#last }).catch(() => {})
  }
  text = () => makeBackup(store.courses, store.evals, undefined, store.passes, store.plan)
  save() {
    saveText(this.text(), `ecosuckslmao-grades-${new Date().toLocaleDateString('en-CA')}.json`, 'application/json')
    this.mark()
    store.say(store.evals.length ? 'Saved. Photos on your evals aren’t in it.' : 'Grades file saved')
  }
}
export const saved = new Saved()
