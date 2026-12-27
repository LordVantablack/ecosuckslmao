import { inBranch } from '../core/branches'
import { codeKey } from '../core/cgpa'
import type { EvalKind } from '../core/evals'
import type { Kind, Sort } from '../core/resources'
import type { Rating } from '../core/reviews'
import { nav } from './nav.svelte'
import { open } from './open.svelte'
import { ratings } from './remote'
import { store } from './store.svelte'

export type Tab = 'files' | 'courses' | 'professors' | 'evals'
/** Whose courses: your own, all, a branch's, or ones they picked. */
export type Whose = 'mine' | 'all' | 'branch' | 'set'
export type FileSort = Sort | 'eval'

const inOne = (branch: string, year: string) => {
  const memo = new Map<string, boolean>()
  return (c: string) => { if (!memo.has(c)) memo.set(c, inBranch(c, branch, year)); return memo.get(c)! }
}

/** What's being looked at in Materials. It outlives the screen, so coming back finds it as it was. */
class Browse {
  tab = $state<Tab>('files')
  q = $state('')

  whose = $state<Whose>('mine')
  branch = $state('')
  year = $state('')
  picked = $state<string[]>([])
  kind = $state<Kind | ''>('')
  from = $state(0)
  sort = $state<FileSort>('eval')

  /** The branch the Courses and Professors lists start on: theirs, or '' for every one. */
  #courses = $state<string | null>(null)
  #profs = $state<string | null>(null)
  own = $derived(store.profile.be || store.profile.msc)
  courseBranch = $derived(this.#courses ?? this.own)
  courseYear = $state('')
  profBranch = $derived(this.#profs ?? this.own)
  setCourseBranch(b: string) { this.#courses = b }
  setProfBranch(b: string) { this.#profs = b }
  /** Starts on the year they're in, because those are the professors they want. */
  #profYear = $state<string | null>(null)
  profYear = $derived(this.#profYear ?? (/^[123]-/.test(store.sem) && this.#profs === null ? store.sem[0]! : ''))
  setProfYear(y: string) { this.#profYear = y }

  /** 'mine', 'all' or a branch */
  evalsOf = $state('mine')
  evalKind = $state<EvalKind | ''>('')

  mine = $derived(new Set(store.codes.map(codeKey)))
  /** Whose evals are listed: everyone's while searching, or with no courses yet. */
  evalReach = $derived(this.evalsOf === 'mine' && (this.q.trim() || !this.mine.size) ? 'all' : this.evalsOf)
  /** A search looks through every course unless they narrowed it themselves, because people search for courses they don't take. So does picking courses, until one is picked, and having no courses yet. */
  reach = $derived<Whose>((this.whose === 'mine' && (this.q.trim() || !this.mine.size)) || (this.whose === 'set' && !this.picked.length) ? 'all' : this.whose)
  /** Which courses the file filters let through. Undefined for all of them. */
  course = $derived.by<((key: string) => boolean) | undefined>(() => {
    if (this.reach === 'mine') return (c) => this.mine.has(c)
    if (this.reach === 'set') return (c) => this.picked.includes(c)
    return this.reach === 'branch' && this.branch ? inOne(this.branch, this.year) : undefined
  })
  within = inOne

  clear() { this.whose = 'mine'; this.branch = this.year = ''; this.picked = []; this.kind = ''; this.from = 0; this.sort = 'eval' }
  /** One course's files, from anywhere in the app. */
  files(course: string) {
    this.clear()
    this.q = ''
    this.whose = 'set'; this.picked = [course]; this.tab = 'files'
    open.professor = open.course = null
    if (nav.place !== 'materials') nav.go('materials')
  }

  ratings = $state.raw<Record<string, Rating>>({})
  #asked = 0
  /** Fetched when the list of courses is opened, at most every few minutes. Without it, the list just has no ratings. */
  loadRatings() {
    if (!store.me || Date.now() - this.#asked < 300000) return
    this.#asked = Date.now()
    ratings().then((r) => (this.ratings = r), () => (this.#asked = 0))
  }
}
export const browse = new Browse()
