import { newId } from '../core/id'
import { liveQuery } from 'dexie'
import type { Counts, Course, Grade, Letter } from '../core/types'
import { niceName, unfinished, type Past } from '../core/setup'
import { NEW_PROFILE, type Profile } from '../core/account'
import type { OwnMove } from '../core/moves'
import { breaksOn, breakLabel, type Break, type Days, type Ignored, type OwnBreak, type SharedBreak } from '../core/breaks'
import { NEW_PREFS, cleanPrefs, type Prefs } from '../core/calendar'
import type { Eval } from '../core/evals'
import type { Marks } from '../core/marks'
import { codeKey, isGuess, unlettered } from '../core/cgpa'
import { semName, semRank } from '../core/semesters'
import { cleanPlan, type Needs, type Plan } from '../core/degree'
import { taking } from '../core/taking'
import { hasLimit, takenIn, tooMany } from '../core/load'
import { cleanBeyond, type Beyond } from '../core/planner'
import { fillMarks, shapeOf, type SharedScheme } from '../core/scheme'
import type { Handled, Resource } from '../core/resources'
import type { SharedEval } from '../core/shared'
import type { People } from '../core/materials'
import { refresh, type PushState } from './push'
import { forgetAccount, hasChanges, joinTwins, readProfile, syncAccount } from './account'
import { RemoteError, deleteAccount, edit, forget, handled, me, myReview, professorList, post, remove, removeBreak, removeReview, removeScheme, saveBreak, shareScheme, signOut, sync, withdraw, writeNamed, writeReview, type Handling, type Me } from './remote'
import { fetchPasses, passId, proof, type Pass } from './passes'
import type { MyReview, ReviewBody } from '../core/reviews'
import { CgDb, type Attachment } from './db'

export const db = new CgDb()

class Store {
  courses = $state.raw<Course[]>([])
  evals = $state.raw<Eval[]>([])
  /** What others have posted, for every course. withShared picks out yours. */
  shared = $state.raw<SharedEval[]>([])
  /** Days with no classes: for everyone, your own, and the ones for everyone you've turned off. Screens ask noClasses() instead. */
  breaks = $state.raw<SharedBreak[]>([])
  /** classes they moved, only for themselves */
  moves = $state.raw<OwnMove[]>([])
  ownBreaks = $state.raw<OwnBreak[]>([])
  ignored = $state.raw<Ignored[]>([])
  schemes = $state.raw<SharedScheme[]>([])
  /** Handouts, notes and papers for every course, so searching them works offline. */
  resources = $state.raw<Resource[]>([])
  /** Professors' mails and rooms. Fetched with everything else and kept for offline, until you sign out. */
  people = $state.raw<People>({})
  /** Your own uploads, and any reported or taken down that you can deal with. Fetched when a screen needs it. */
  handling = $state.raw<Handling>({ mine: [], reported: [], gone: [] })
  /** Who's signed in. Kept on the device, so it's known offline too. pull() refreshes it. */
  me = $state.raw<Me | null>(null)
  /** Name, branch and so on, the same on every device. `done` says setup is finished. */
  profile = $state.raw<Profile>(NEW_PROFILE)
  /** Their name, as they corrected it or as Google has it. */
  name = $derived(this.profile.name || niceName(this.me?.name ?? ''))
  /** They put setup off, so Home and More offer it. */
  unset = $derived(!!this.me && unfinished(this.profile, this.me.email, this.courses.length))
  /** Whose courses are on this device, when that isn't who just signed in. Nothing syncs until they choose. */
  other = $state.raw<string | null>(null)
  /** Passes to review courses anonymously. They only ever leave this device in a backup, or with a review. */
  passes = $state.raw<Pass[]>([])
  /** How long before an eval to send a notification, in minutes. */
  alerts = $derived(this.profile.alerts)
  /** What a tapped notification asked for: an eval's id or a course's marks. */
  link = $state.raw<{ eval?: string; marks?: string } | null>(null)
  /** This semester's course codes, without any they've dropped. */
  codes = $derived([...new Set(this.courses.filter((c) => c.sem === this.sem && c.code && taking(c)).map((c) => c.code))])
  /** The view and switches the calendar was left on, on this device. */
  calendar = $state.raw<Prefs>(NEW_PREFS)
  sem = $state('1-1')
  target = $state('')
  /** Planning past this semester: a CGPA to finish on, and the student's guess at what's left. Kept on this device only. */
  beyond = $state.raw<Beyond>({})
  /** The minor they picked, and what their ERP sheet says the degree needs. Kept on this device only. */
  plan = $state.raw<Plan>({})
  /** Things shown only once on this device, such as the greeting and the question about reminders. */
  seen = $state.raw<string[]>([])
  /** When the shared posts were last fetched, for "Offline, saved 8:10 AM". 0 if never. */
  fetched = $state(0)
  ready = $state(false)
  /** False when this browser won't let us save, e.g. some private windows. */
  saving = $state(true)
  toast = $state.raw<{ text: string; undo?: () => void } | null>(null)
  #timer = 0

  async start() {
    try {
      const [sem, target, who, alerts, profile, owner, beyond, seen, fetched, people, calendar, plan] = await Promise.all(['sem', 'target', 'me', 'alerts', 'profile', 'owner', 'beyond', 'seen', 'fetched', 'people', 'calendar', 'plan'].map((k) => db.settings.get(k)))
      this.calendar = cleanPrefs(calendar?.value)
      if (who?.value) this.me = who.value as Me
      if (profile) this.profile = await readProfile(db)
      else if (Array.isArray(alerts?.value)) this.profile = { ...NEW_PROFILE, alerts: alerts.value } // from before accounts
      if (people?.value) this.people = people.value as People
      if (typeof sem?.value === 'string') this.sem = sem.value
      if (typeof target?.value === 'string') this.target = target.value
      this.beyond = cleanBeyond(beyond?.value)
      this.plan = cleanPlan(plan?.value)
      if (Array.isArray(seen?.value)) this.seen = seen.value
      if (typeof fetched?.value === 'number') this.fetched = fetched.value
      await joinTwins(db)
      this.courses = sort(await db.courses.toArray())
      this.evals = await db.evals.toArray()
      ;[this.shared, this.schemes, this.passes, this.resources] = await Promise.all([db.shared.toArray(), db.schemes.toArray(), db.passes.toArray(), db.resources.toArray()])
      ;[this.breaks, this.ownBreaks, this.ignored, this.moves] = await Promise.all([db.breaks.toArray(), db.ownBreaks.toArray(), db.ignoredBreaks.toArray(), db.moves.toArray()])
      this.#whose(owner?.value)
      liveQuery(() => Promise.all([db.breaks.toArray(), db.ownBreaks.toArray(), db.ignoredBreaks.toArray()])).subscribe({ next: ([all, own, off]) => { this.breaks = all; this.ownBreaks = own; this.ignored = off; this.#later() }, error: () => (this.saving = false) })
      liveQuery(() => db.moves.toArray()).subscribe({ next: (l) => { this.moves = l; this.#later() }, error: () => (this.saving = false) })
      liveQuery(() => db.evals.toArray()).subscribe({ next: (l) => { this.evals = l; this.#later() }, error: () => (this.saving = false) })
      // Keeps two open tabs in step.
      liveQuery(() => db.courses.toArray()).subscribe({ next: (l) => { this.courses = sort(l); this.#later() }, error: () => (this.saving = false) })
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
  /** Undo brings it back, files and all. */
  async removeEval(e: Eval, text = `Removed ${e.title || e.code || e.kind}`) {
    const files = await this.filesOf(e.id)
    this.evals = this.evals.filter((x) => x.id !== e.id)
    this.say(text, () => this.putEval(e, files))
    if (this.saving) await db.transaction('rw', db.evals, db.files, async () => { await db.evals.delete(e.id); await db.files.where('evalId').equals(e.id).delete() }).catch(() => (this.saving = false))
  }
  /** Removes an eval without the undo message. */
  async dropEval(id: string) {
    this.evals = this.evals.filter((x) => x.id !== id)
    if (this.saving) await db.evals.delete(id).catch(() => (this.saving = false))
  }
  addEvals(list: Eval[], files: Attachment[] = []) {
    const ids = new Set(list.map((e) => e.id))
    this.evals = [...this.evals.filter((e) => !ids.has(e.id)), ...list]
    if (this.saving) db.transaction('rw', db.evals, db.files, async () => { await db.evals.bulkPut(list); await db.files.bulkPut(files) }).catch(() => (this.saving = false))
  }

  /**
   * Why there are no classes on this date, such as '2027-04-05', or null if classes are on as usual.
   * Every screen that shows classes asks this. Evals and reminders show either way.
   */
  noClasses(date: string): Break | null { return breaksOn(date, this.breaks, this.ownBreaks, this.ignored)[0] ?? null }
  /** Adds or changes your own days off. */
  putBreak(d: Days, id: string = newId()) {
    const { name, first, last } = d
    const b: OwnBreak = { id, name, first, last }
    this.ownBreaks = [...this.ownBreaks.filter((x) => x.id !== id), b]
    if (this.saving) db.ownBreaks.put(b).catch(() => (this.saving = false))
  }
  dropBreak(b: OwnBreak) {
    this.ownBreaks = this.ownBreaks.filter((x) => x.id !== b.id)
    if (this.saving) db.ownBreaks.delete(b.id).catch(() => (this.saving = false))
    this.say(`Removed ${breakLabel(b)}`, () => this.putBreak(b, b.id))
  }
  /** "Show my classes anyway", for this student only. */
  ignoreBreak(id: string, on = true) {
    this.ignored = [...this.ignored.filter((x) => x.id !== id), ...(on ? [{ id }] : [])]
    if (!this.saving) return
    const saved: Promise<unknown> = on ? db.ignoredBreaks.put({ id }) : db.ignoredBreaks.delete(id)
    saved.catch(() => (this.saving = false))
  }
  /** Moves classes, or puts them back: `gone` are the ids to forget. Says so, with Undo. */
  move(text: string, add: OwnMove[], gone: string[] = []) {
    const swap = (add: OwnMove[], gone: string[]) => {
      const ids = new Set([...gone, ...add.map((m) => m.id)])
      const before = this.moves.filter((m) => ids.has(m.id))
      this.moves = [...this.moves.filter((m) => !ids.has(m.id)), ...add]
      if (this.saving) db.transaction('rw', db.moves, async () => { await db.moves.bulkDelete([...ids]); await db.moves.bulkPut(add) }).catch(() => (this.saving = false))
      return before
    }
    const before = swap(add, gone)
    this.say(text, () => swap(before, add.map((m) => m.id)))
  }
  /** The owner sets days with no classes for everyone. Throws a RemoteError fit to show. */
  async shareBreak(d: Days, old?: SharedBreak): Promise<SharedBreak> {
    const b = await this.#fresh(() => saveBreak(d, old))
    this.breaks = [...this.breaks.filter((x) => x.id !== b.id), b]
    if (this.saving) await db.breaks.put(b).catch(() => {})
    return b
  }
  async unshareBreak(b: SharedBreak) {
    await this.#fresh(() => removeBreak(b))
    this.breaks = this.breaks.filter((x) => x.id !== b.id)
    if (this.saving) await db.breaks.delete(b.id).catch(() => {})
  }

  #whose(owner: unknown) { this.other = typeof owner === 'string' && this.me && owner !== this.me.email && (this.courses.length || this.evals.length || this.ownBreaks.length) ? owner : null }
  /** Fetches shared posts and schemes, and fills in this semester's trackers. Needs sign-in; throws a RemoteError. */
  async pull() {
    try { this.me = await me() } catch (e) {
      if (e instanceof RemoteError && e.status === 401) { this.me = null; this.#set('me', null); await forgetAccount(db).catch(() => {}) }
      throw e
    }
    this.#set('me', this.me)
    this.#whose((await db.settings.get('owner'))?.value)
    await sync(db)
    ;[this.shared, this.schemes, this.resources, this.breaks] = await Promise.all([db.shared.toArray(), db.schemes.toArray(), db.resources.toArray(), db.breaks.toArray()])
    this.fetched = Date.now()
    this.#set('fetched', this.fetched)
    // They hardly ever change, so once a day is enough.
    const asked = Number((await db.settings.get('peopleAt'))?.value ?? 0)
    if (Date.now() - asked > 86400000) await professorList().then((p) => { this.people = p; this.#set('people', p); this.#set('peopleAt', Object.keys(p).length ? Date.now() : 0) }, () => {})
    if (this.other) return
    await db.settings.put({ key: 'owner', value: this.me.email })
    await this.#sync()
    const filled = fillMarks(this.courses, this.sem, this.schemes)
    if (filled.length) await this.putMany(filled)
    // Courses may have changed since notifications were turned on.
    await refresh(db, this.me.pushKey, this.codes, this.alerts).catch(() => {})
    await this.getPasses().catch(() => {})
  }
  /** Fetches any review passes this device is missing, for every course it has. */
  async getPasses() {
    if (!this.me) return
    try { await fetchPasses(db, this.me.email, this.courses.map((c) => c.code)) } finally { this.passes = await db.passes.toArray() }
  }
  passFor(course: string) {
    return this.me ? this.passes.find((p) => p.id === passId(this.me!.email, course)) : undefined
  }
  addPasses(l: Pass[]) {
    this.passes = [...this.passes.filter((p) => !l.some((x) => x.id === p.id)), ...l]
    if (this.saving) db.passes.bulkPut(l).catch(() => (this.saving = false))
  }
  async saveReview(p: Pass, r: ReviewBody, named: boolean): Promise<MyReview> {
    // Marked first: if the reply is lost, the review may still have arrived.
    this.addPasses([{ ...p, used: true }])
    return (await (named ? writeNamed : writeReview)(proof(p), r)).review
  }
  async ownReview(p: Pass): Promise<{ review: MyReview | null; named: boolean }> {
    return p.used ? myReview(proof(p)) : { review: null, named: false }
  }
  async dropReview(p: Pass) {
    // Still marked used, so we keep asking whether it can be anonymous.
    await removeReview(proof(p))
  }
  async #sync() {
    await syncAccount(db)
    const [c, e, p, sem] = await Promise.all([db.courses.toArray(), db.evals.toArray(), readProfile(db), db.settings.get('sem')])
    this.courses = sort(c); this.evals = e; this.profile = p
    if (typeof sem?.value === 'string') this.sem = sem.value
  }
  #soon = 0
  /** Saves changes to the account a few seconds after the last one. If that fails, the next pull does it. */
  #later() {
    if (!this.me || this.other) return
    clearTimeout(this.#soon)
    this.#soon = window.setTimeout(async () => { if (this.me && !this.other && (await hasChanges(db))) await this.#sync().catch(() => {}) }, 3000)
  }
  async setProfile(p: Partial<Profile>) {
    this.profile = { ...this.profile, ...p }
    if (this.saving) await db.settings.put({ key: 'profile', value: $state.snapshot(this.profile) }).catch(() => {})
    this.#later()
  }
  /** Empties this device, grades included. Someone else's account, or a borrowed laptop. `then` is what to open with. */
  async clearDevice(then = '') {
    clearTimeout(this.#soon)
    await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((t) => t.clear())))
    location.replace(location.pathname + then)
  }
  /** Removes the account from the server. Everything on this device stays. */
  async deleteAccount() {
    clearTimeout(this.#soon)
    await deleteAccount()
    await forget(db)
    await this.#out()
  }
  /** Posts an eval for everyone in its course, or saves changes to one. Throws a RemoteError fit to show. */
  async postEval(e: Eval, old?: SharedEval): Promise<SharedEval> {
    const saved = await this.#fresh(() => (old ? edit({ ...old, ...e, id: old.id, exam: old.exam }) : post(e)))
    this.shared = [...this.shared.filter((x) => x.id !== saved.id), saved]
    if (this.saving) await db.shared.put(saved).catch(() => {})
    return saved
  }
  /** They've looked at an eval that had moved, so it stops being marked as changed. */
  async sawChange(id: string) {
    const now = this.shared.find((x) => x.id === id)
    if (!now?.was) return
    const { was: _, ...rest } = now
    this.shared = this.shared.map((x) => (x.id === id ? rest : x))
    if (this.saving) await db.shared.put(rest).catch(() => {})
  }
  async unpostEval(e: SharedEval) {
    await this.#fresh(() => remove(e))
    this.shared = this.shared.filter((x) => x.id !== e.id)
    if (this.saving) await db.shared.delete(e.id).catch(() => {})
  }
  /** Everything shared goes from this device. Grades, marks and your own evals stay. Throws a RemoteError if offline. */
  async signOut() {
    clearTimeout(this.#soon)
    if (!this.other) await syncAccount(db) // so nothing changed here is lost to the other devices
    await signOut(db)
    await this.#out()
  }
  async #out() {
    await forgetAccount(db)
    this.me = null
    this.other = null
    this.#set('me', null)
    this.shared = []
    this.schemes = []
    this.resources = []
    this.people = {}
    this.breaks = []
    this.handling = { mine: [], reported: [], gone: [] }
  }
  /** Shares how a course is marked, from your own tracker. Throws a RemoteError fit to show. */
  async share(c: Course) {
    const marks = c.marks!
    const key = codeKey(c.code)
    const s = await this.#fresh(() => shareScheme(c.code, marks, this.schemes.find((x) => x.course === key)))
    this.schemes = [...this.schemes.filter((x) => x.course !== key), s]
    if (this.saving) await db.schemes.put(s).catch(() => {})
    // From now on it's the shared setup, so it follows later changes by others.
    const now = this.courses.find((x) => x.id === c.id)?.marks
    if (now) await this.setMarks(c.id, { ...now, shape: shapeOf(marks) })
  }
  async unshare(s: SharedScheme) {
    await this.#fresh(() => removeScheme(s))
    this.schemes = this.schemes.filter((x) => x.course !== s.course)
    if (this.saving) await db.schemes.delete(s.course).catch(() => {})
  }
  async loadHandling() { this.handling = await handled() }
  /** Runs a change to a resource, shows its result at once, and refreshes those lists. Throws a RemoteError fit to show. */
  async handle(run: () => Promise<Handled>): Promise<void> {
    const { state, reason, mine, ...plain } = await this.#fresh(run)
    this.resources = [...this.resources.filter((x) => x.id !== plain.id), ...(state === 'live' ? [plain] : [])]
    if (this.saving) await Promise.resolve(state === 'live' ? db.resources.put(plain) : db.resources.delete(plain.id)).catch(() => {})
    await this.loadHandling().catch(() => {})
  }
  /** Takes back your own upload. Throws a RemoteError fit to show. */
  async takeBack(r: Resource) {
    await this.#fresh(() => withdraw(r))
    this.resources = this.resources.filter((x) => x.id !== r.id)
    if (this.saving) await db.resources.delete(r.id).catch(() => {})
    await this.loadHandling().catch(() => {})
  }
  /** If someone else got there first, fetches their version before passing the error on. */
  async #fresh<T>(run: () => Promise<T>): Promise<T> {
    try { return await run() } catch (e) {
      if (e instanceof RemoteError && e.status === 409) await this.pull().catch(() => {})
      throw e
    }
  }

  put(c: Course) {
    return this.#write([...this.courses.filter((x) => x.id !== c.id), c], () => db.courses.put(c))
  }
  add(c: Omit<Course, 'id' | 'order'>) {
    // Adding one they dropped puts it back, marks and all, instead of listing it twice.
    const dropped = c.code && this.courses.find((x) => x.sem === c.sem && codeKey(x.code) === codeKey(c.code) && !taking(x))
    if (dropped) return this.put({ ...dropped, ...c })
    const order = Math.max(0, ...this.courses.map((x) => x.order)) + 1
    return this.put({ ...c, id: newId(), order })
  }
  setGrade(c: Course, grade: Grade | null) {
    if (c.guess && grade !== null) {
      // The A was the app's, so it isn't kept as what they expected.
      const { guess: _, expected: __, ...rest } = c
      return this.put({ ...rest, grade })
    }
    return this.put({ ...c, grade })
  }
  setExpected(c: Course, g: Letter | null) {
    const { expected: _, ...rest } = c
    return this.put(g ? { ...rest, expected: g } : rest)
  }
  setMarks(id: string, marks: Marks) {
    const c = this.courses.find((x) => x.id === id)
    return c && this.put({ ...c, marks })
  }
  /** Why this course can't go in its semester, or '' if it can: past 25 units, BITS turns it away. An edited one is compared with how it was. */
  full(c: Pick<Course, 'code' | 'title' | 'units' | 'sem'> & { id?: string }) {
    if (!hasLimit(c.sem, this.sem)) return ''
    const before = takenIn(this.courses, c.sem)
    return tooMany(before, [...before.filter((x) => x.id !== c.id), c], c.title || c.code)
  }
  /** Gone everywhere, CGPA too, as if it was never added. Dropping is for a course they withdrew from. Undo brings all of it back. */
  async remove(c: Course) {
    // Its evals go too, unless they're for another go at the same course.
    const rest = this.courses.filter((x) => x.id !== c.id)
    const back = c.sem === this.sem && !rest.some((x) => x.sem === c.sem && c.code && codeKey(x.code) === codeKey(c.code)) ? await this.#takeEvals(c) : () => {}
    this.say(`Removed ${c.title || c.code}`, () => { this.put(c); back() })
    return this.#write(this.courses.filter((x) => x.id !== c.id), () => db.courses.delete(c.id))
  }
  /** Removes their own evals for a course. Returns what puts them back. */
  async #takeEvals(c: Course) {
    const evals = this.evals.filter((e) => e.code && codeKey(e.code) === codeKey(c.code))
    const files = (await Promise.all(evals.map((e) => this.filesOf(e.id)))).flat()
    for (const e of evals) this.dropEval(e.id)
    if (this.saving && files.length) db.files.bulkDelete(files.map((f) => f.id)).catch(() => (this.saving = false))
    return () => this.addEvals(evals, files)
  }
  /**
   * Off the schedule and every course list, with its own evals. It stays in CGPA as a W, which counts for nothing.
   * Undo brings all of it back.
   */
  async drop(c: Course) {
    const back = await this.#takeEvals(c)
    this.say(`Dropped ${c.title || c.code}. It’s a W in CGPA`, () => { this.put(c); back() })
    return this.put({ ...c, grade: 'W' })
  }
  replaceAll(list: Course[], text: string, plan: Plan = {}) {
    const before = this.courses, was = this.plan
    this.setPlan(plan)
    const swap = (l: Course[]) =>
      this.#write(l, () => db.transaction('rw', db.courses, async () => { await db.courses.clear(); await db.courses.bulkPut(l) }))
    this.say(text, () => { this.setPlan({ minor: undefined, needs: undefined, ...was }); return swap(before) })
    return swap(list)
  }

  /** Saves several changed courses at once. */
  putMany(list: Course[]) {
    const ids = new Set(list.map((c) => c.id))
    return this.#write([...this.courses.filter((c) => !ids.has(c.id)), ...list], () => db.courses.bulkPut(list))
  }

  see(what: string) {
    if (this.seen.includes(what)) return
    this.seen = [...this.seen, what]
    this.#set('seen', this.seen)
  }
  /** Moves on to a semester with these courses. Earlier semesters aren't touched, grades and all. Returns what takes it back. */
  async startSem(sem: string, list: Pick<Course, 'code' | 'title' | 'units'>[]) {
    const last = Math.max(0, ...this.courses.map((c) => c.order))
    const added = list.map((c, i): Course => ({ ...c, id: newId(), sem, grade: null, order: last + i + 1 })), was = this.sem
    await this.putMany(added)
    this.setSem(sem)
    return () => {
      const ids = added.map((c) => c.id)
      this.setSem(was)
      return this.#write(this.courses.filter((c) => !ids.includes(c.id)), () => db.courses.bulkDelete(ids))
    }
  }
  /** Whether anything before this semester has a grade, or one they expect. */
  hasPast(sem = this.sem) { return this.courses.some((c) => semRank(c.sem) < semRank(sem) && (c.grade !== null || c.expected)) }
  /**
   * Fills in the semesters before this one, each course with an expected A to start from. Only semesters with nothing in them
   * get courses. If nothing at all has a grade yet, as on a second device, the courses already there start from an A too.
   */
  fillPast(list: Past[], sem = this.sem) {
    const last = Math.max(0, ...this.courses.map((c) => c.order))
    const full = new Set(this.courses.map((c) => c.sem)), have = new Set(this.courses.map((c) => codeKey(c.code)))
    const start = (code: string) => (unlettered(code) ? { grade: null } : ({ grade: null, expected: 'A', guess: true } as const))
    const bare = this.hasPast(sem) ? [] : this.courses.filter((c) => semRank(c.sem) < semRank(sem))
    return this.putMany([...bare.map((c) => ({ ...c, ...start(c.code) })),
      ...list.filter((c) => !full.has(c.sem) && !have.has(codeKey(c.code))).map((c, i) => ({ ...c, ...start(c.code), id: newId(), order: last + i + 1 }))])
  }
  /** What's still a guess in this semester was right. */
  keepGuesses(sem: string) {
    const was = this.courses.filter((c) => c.sem === sem && isGuess(c))
    this.say(`${semName(sem)} is done`, () => this.putMany(was))
    return this.putMany(was.map(({ guess: _, expected, ...c }) => ({ ...c, grade: expected! })))
  }
  setSem(s: string) { this.sem = s; this.#set('sem', s) }
  /** Makes a semester the current one. Home, Calendar and Marks all follow it, so it can be undone. */
  goTo(sem: string) {
    const was = this.sem
    this.setSem(sem)
    this.say(`You’re in ${semName(sem)} now`, () => this.setSem(was))
  }
  setAlerts(l: number[]) { return this.setProfile({ alerts: l }) }
  setCalendar(p: Prefs) { this.calendar = p; this.#set('calendar', p) }
  /** Whether to ask about notifications now: only once, and only if they're off. Returns what to say, or null. */
  async askPush(check: () => Promise<PushState>): Promise<PushState | null> {
    if (!this.me || __PREVIEW__ || (await db.settings.get('askedPush').catch(() => null))?.value) return null
    const s = await check().catch(() => 'unsupported' as const)
    if (s !== 'off' && s !== 'install') return null
    this.#set('askedPush', true)
    return s
  }
  setTarget(t: string) { this.target = t; this.#set('target', t) }
  setBeyond(b: Beyond) { this.beyond = cleanBeyond({ ...this.beyond, ...b }); this.#set('beyond', this.beyond) }
  /** What the whole degree needs, from an ERP sheet. It replaces what an earlier sheet said. */
  setNeeds(needs: Needs | undefined) { this.setPlan({ needs }) }
  setPlan(p: Plan) { this.plan = cleanPlan({ ...this.plan, ...p }); this.#set('plan', this.plan) }
  /** What a course counts as, on every attempt at it. Undefined goes back to where the app puts it. */
  setCounts(code: string, counts: Counts | undefined) {
    return this.putMany(this.courses.filter((c) => codeKey(c.code) === codeKey(code)).map(({ counts: _, ...c }) => ({ ...c, ...(counts && { counts }) })))
  }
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
