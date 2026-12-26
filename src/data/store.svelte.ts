import { liveQuery } from 'dexie'
import type { Course, Grade } from '../core/types'
import type { Eval } from '../core/evals'
import type { Marks } from '../core/marks'
import { fillMarks, type SharedScheme } from '../core/scheme'
import type { SharedEval } from '../core/shared'
import { sync } from './remote'
import { CgDb, type Attachment } from './db'

const db = new CgDb()

class Store {
  courses = $state.raw<Course[]>([])
  evals = $state.raw<Eval[]>([])
  /** What others have posted, for every course. withShared picks out yours. */
  shared = $state.raw<SharedEval[]>([])
  schemes = $state.raw<SharedScheme[]>([])
  sem = $state('1-1')
  target = $state('')
  ready = $state(false)
  /** False when this browser won't let us save, e.g. some private windows. */
  saving = $state(true)
  toast = $state.raw<{ text: string; undo?: () => void } | null>(null)
  #timer = 0

  async start() {
    try {
      const [sem, target] = await Promise.all([db.settings.get('sem'), db.settings.get('target')])
      if (typeof sem?.value === 'string') this.sem = sem.value
      if (typeof target?.value === 'string') this.target = target.value
      this.courses = sort(await db.courses.toArray())
      this.evals = await db.evals.toArray()
      ;[this.shared, this.schemes] = await Promise.all([db.shared.toArray(), db.schemes.toArray()])
      liveQuery(() => db.evals.toArray()).subscribe({ next: (l) => (this.evals = l), error: () => (this.saving = false) })
      // Keeps two open tabs in step.
      liveQuery(() => db.courses.toArray()).subscribe({ next: (l) => (this.courses = sort(l)), error: () => (this.saving = false) })
    } catch {
      this.saving = false
    }
    this.ready = true
  }

  /** Shows the change at once, then saves it. If saving fails, says so. */
  async #write(next: Course[], save: () => Promise<unknown>) {
    this.courses = sort(next)
    if (!this.saving) return
    try {
      await save()
      navigator.storage?.persist?.().catch(() => {})
    } catch {
      this.saving = false
    }
  }

  /** Saves an eval with its files: `add` are new, `drop` are ids to delete. */
  async putEval(e: Eval, add: Attachment[] = [], drop: string[] = []) {
    this.evals = [...this.evals.filter((x) => x.id !== e.id), e]
    if (!this.saving) return
    try {
      await db.transaction('rw', db.evals, db.files, async () => {
        await db.evals.put(e)
        await db.files.bulkDelete(drop)
        await db.files.bulkPut(add)
      })
      navigator.storage?.persist?.().catch(() => {})
    } catch (err) {
      if ((err as Error).name.includes('Quota')) this.say('Not saved: this device is out of space')
      else this.saving = false
    }
  }
  filesOf(id: string): Promise<Attachment[]> {
    return this.saving ? db.files.where('evalId').equals(id).toArray().catch(() => []) : Promise.resolve([])
  }
  async removeEval(e: Eval) {
    const files = await this.filesOf(e.id)
    this.evals = this.evals.filter((x) => x.id !== e.id)
    this.say(`Removed ${e.title || e.code || e.kind}`, () => this.putEval(e, files))
    if (this.saving) await db.transaction('rw', db.evals, db.files, async () => { await db.evals.delete(e.id); await db.files.where('evalId').equals(e.id).delete() }).catch(() => (this.saving = false))
  }
  addEvals(list: Eval[]) {
    const ids = new Set(list.map((e) => e.id))
    this.evals = [...this.evals.filter((e) => !ids.has(e.id)), ...list]
    if (this.saving) db.evals.bulkPut(list).catch(() => (this.saving = false))
  }

  /** Fetches shared posts and schemes, and fills in this semester's trackers. Needs sign-in; throws a RemoteError. */
  async pull() {
    await sync(db)
    ;[this.shared, this.schemes] = await Promise.all([db.shared.toArray(), db.schemes.toArray()])
    const filled = fillMarks(this.courses, this.sem, this.schemes)
    if (filled.length) await this.putMany(filled)
  }

  put(c: Course) {
    return this.#write([...this.courses.filter((x) => x.id !== c.id), c], () => db.courses.put(c))
  }
  add(c: Omit<Course, 'id' | 'order'>) {
    const order = Math.max(0, ...this.courses.map((x) => x.order)) + 1
    return this.put({ ...c, id: crypto.randomUUID(), order })
  }
  setGrade(c: Course, grade: Grade | null) {
    return this.put({ ...c, grade })
  }
  setMarks(id: string, marks: Marks) {
    const c = this.courses.find((x) => x.id === id)
    return c && this.put({ ...c, marks })
  }
  remove(c: Course) {
    this.say(`Removed ${c.code || c.title}`, () => this.put(c))
    return this.#write(this.courses.filter((x) => x.id !== c.id), () => db.courses.delete(c.id))
  }
  replaceAll(list: Course[], text: string) {
    const before = this.courses
    const swap = (l: Course[]) =>
      this.#write(l, () => db.transaction('rw', db.courses, async () => { await db.courses.clear(); await db.courses.bulkPut(l) }))
    this.say(text, () => swap(before))
    return swap(list)
  }

  /** Saves several changed courses at once. */
  putMany(list: Course[]) {
    const ids = new Set(list.map((c) => c.id))
    return this.#write([...this.courses.filter((c) => !ids.has(c.id)), ...list], () => db.courses.bulkPut(list))
  }

  setSem(s: string) { this.sem = s; this.#set('sem', s) }
  setTarget(t: string) { this.target = t; this.#set('target', t) }
  #set(key: string, value: unknown) { if (this.saving) db.settings.put({ key, value }).catch(() => {}) }

  say(text: string, undo?: () => void) {
    clearTimeout(this.#timer)
    this.toast = { text, undo }
    this.#timer = window.setTimeout(() => (this.toast = null), undo ? 8000 : 3500)
  }
  hush() { this.toast = null }
}

const sort = (l: Course[]) => [...l].sort((a, b) => a.order - b.order)
export const store = new Store()
