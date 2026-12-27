import type { People } from '../core/materials'
import type { Days, SharedBreak } from '../core/breaks'
import type { Eval } from '../core/evals'
import type { HeldRole, LogEntry } from '../core/roles'
import { toScheme, type SharedScheme } from '../core/scheme'
import type { Details, Handled, Resource, ResourceChange, State } from '../core/resources'
import type { Marks } from '../core/marks'
import type { MyReview, QueuedReview, Rating, Review, ReviewBody } from '../core/reviews'
import type { ReportedSeating, Seating } from '../core/seating'
import { withChange, type SharedEval, type SharedPost } from '../core/shared'
import type { CgDb } from './db'

export interface Me { email: string; name: string; admin: boolean; roles: HeldRole[]; /** for turnOn in push.ts */ pushKey: string }

/** `status` 0 means the server couldn't be reached. The message is fit to show. */
export class RemoteError extends Error {
  constructor(readonly status: number, message: string, /** anything else the server said */ readonly more: any = {}) { super(message) }
}

export async function call<T>(method: string, path: string, body?: unknown, extra: RequestInit = {}): Promise<T> {
  let r: Response
  try {
    r = await fetch(`/api/${path}`, { ...extra, method, ...(body === undefined ? {} : body instanceof Blob ? { body } : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }) })
  } catch {
    throw new RemoteError(0, 'You’re offline. Try again when you’re connected.')
  }
  const data = (await r.json().catch(() => null)) as any
  if (!r.ok || data === null) throw new RemoteError(r.status, data?.error ?? 'The server isn’t answering. Try again soon.', data ?? {})
  return data
}

/** Send the browser here to sign in. It comes back to /?signin=ok, wrong-account, cancelled or failed. */
export const SIGN_IN = '/api/auth/start'
export const me = () => call<Me>('GET', 'me')
/** Removes everything the server holds about you and signs out every device. */
export const deleteAccount = () => call<{}>('DELETE', 'account')
export const post = (e: Eval) => call<SharedEval>('POST', 'posts', e)
export const edit = (e: SharedEval) => call<SharedEval>('PUT', `posts/${e.id}`, e)
export const remove = (e: SharedEval) => call<{}>('DELETE', `posts/${e.id}`, { version: e.version })
export const flag = (id: string, reason: string) => call<{}>('POST', `posts/${id}/flags`, { reason })
/** Days with no classes for everyone. Only the owner can change them. `old` is the one it replaces. */
export const saveBreak = (d: Days, old?: SharedBreak) => call<SharedBreak>(old ? 'PUT' : 'POST', old ? `breaks/${old.id}` : 'breaks', { ...d, version: old?.version })
export const removeBreak = (b: SharedBreak) => call<{}>('DELETE', `breaks/${b.id}`, { version: b.version })
export interface Appointed extends HeldRole { email: string; at: number; /** they took it on themselves */ volunteer: number; /** null until they first sign in */ name: string | null }
export const people = () => call<Appointed[]>('GET', 'roles')
export const openRoles = (courses: string[], branches: string[]) => call<{ open: HeldRole[] }>('GET', `roles/open?courses=${courses.map(encodeURIComponent).join()}&branches=${branches.join()}`)
export const volunteer = (r: HeldRole) => call<{}>('POST', 'roles/volunteer', r)
export const appoint = (r: HeldRole & { email: string }) => call<{}>('POST', 'roles', r)
export const unappoint = (r: HeldRole & { email: string }) => call<{}>('DELETE', 'roles', r)
/** Whose address this is. Null if they haven't signed in yet. */
export interface Known { name: string | null; be?: string; msc?: string; joined?: number }
export const nameFor = (email: string) => call<Known>('GET', `roles/name?email=${encodeURIComponent(email)}`)
/** Newest first, 50 at a time. `before` is the last id you have. The owner can ask for one `branch`. */
export const log = (before = 0, branch = '') => call<{ log: LogEntry[]; more: boolean }>('GET', `log?before=${before}&branch=${encodeURIComponent(branch)}`)
export const flags = (id: string) => call<{ reason: string; at: number }[]>('GET', `posts/${id}/flags`)

/** Shares how a course is marked, taken from your own tracker without your scores. `old` is the shared one it replaces. */
export const shareScheme = (code: string, m: Marks, old?: SharedScheme) => call<SharedScheme>('PUT', `schemes/${encodeURIComponent(code)}`, { ...toScheme(m), version: old?.version ?? 0 })
export const removeScheme = (s: SharedScheme) => call<{}>('DELETE', `schemes/${s.course}`, { version: s.version })

/** What's sent before a file: enough to catch repeats without uploading anything. */
export interface FileFacts { sha: string; from: string; size: number; pages: number; terms: string; sketch: number[] | null }
export type Handling = Record<'mine' | 'reported' | 'gone', Handled[]>
export const handled = () => call<Handling>('GET', 'resources/handled')
/** `different` says the person has checked it isn't the look-alike the server found. */
export const addLink = (d: Details, url: string) => call<Handled>('POST', 'resources', { ...d, url })
export async function addFile(d: Details, file: FileFacts, bytes: Uint8Array, different = false): Promise<Handled> {
  const { id } = await call<{ id: string }>('POST', 'resources', { ...d, file, different })
  return call<Handled>('PUT', `resources/${id}/file`, new Blob([bytes as BlobPart], { type: 'application/pdf' }))
}
export const editResource = (r: Resource, d: Details) => call<Handled>('PUT', `resources/${r.id}`, { ...d, version: r.version })
export const decideResource = (r: Resource, state: State, reason = '') => call<Handled>('PUT', `resources/${r.id}/state`, { state, reason, version: r.version })
export const withdraw = (r: Resource) => call<{}>('DELETE', `resources/${r.id}`)
export const reportResource = (id: string, reason: string) => call<{}>('POST', `resources/${id}/flags`, { reason })
export const resourceReports = (id: string) => call<{ reason: string; at: number }[]>('GET', `resources/${id}/flags`)
export const fileUrl = (r: Resource) => r.url ?? `/api/resources/${r.id}/file`
export const seatingOf = (key: string) => call<Seating[]>('GET', `seating?of=${encodeURIComponent(key)}`)
export const reportedSeating = () => call<ReportedSeating[]>('GET', 'seating')
export const addSeating = (key: string, name: string, file: Blob) => call<Seating>('POST', `seating?of=${encodeURIComponent(key)}&name=${encodeURIComponent(name)}`, file)
export const removeSeating = (id: string) => call<{}>('DELETE', `seating/${id}`)
export const keepSeating = (id: string) => call<{}>('POST', `seating/${id}/keep`)
export const flagSeating = (id: string, reason: string) => call<{}>('POST', `seating/${id}/flags`, { reason })
export const seatingUrl = (id: string) => `/api/seating/${id}`
/** Proof that this phone was given a pass for a course. It never says whose phone. */
export interface Proof { course: string; secret: string; pass: string }
export const passes = (l: { course: string; blinded: string }[]) => call<{ course: string; stamped: string | null }[]>('POST', 'reviews/passes', { passes: l })
/** Sent without the sign-in cookie, so the server isn't told who is writing. Never add anything here that says. */
const unsigned = <T>(path: string, body: unknown) => call<T>('POST', `reviews/${path}`, body, { credentials: 'omit', referrerPolicy: 'no-referrer' })
export const writeReview = (p: Proof, r: ReviewBody) => unsigned<{ review: MyReview }>('write', { ...r, ...p })
/** Signed in, so the server puts the name and ID from their account on it. */
export const writeNamed = (p: Proof, r: ReviewBody) => call<{ review: MyReview }>('POST', 'reviews/write-named', { ...r, ...p })
export const myReview = (p: Proof) => unsigned<{ review: MyReview | null; /** this pass has been used with a name, so it can't be anonymous again */ named: boolean }>('mine', p)
export const removeReview = (p: Proof) => unsigned<{}>('remove', p)
export const reviewsOf = (course: string) => call<{ reviews: Review[]; few: boolean }>('GET', `reviews/of/${encodeURIComponent(course)}`)
/** Professors' mails and rooms, by name. */
export const professorList = () => call<People>('GET', 'professors')
export const ratings = () => call<Record<string, Rating>>('GET', 'reviews/ratings')
export const reportReview = (id: string, reason: string) => call<{}>('POST', `reviews/${id}/report`, { reason })
export const reviewQueue = () => call<QueuedReview[]>('GET', 'reviews')
export const decide = (r: QueuedReview, choice: 'approve' | 'reject' | 'hide' | 'keep', why = '') => call<{}>('POST', `reviews/${r.id}/decide`, { choice, version: r.version, why })

/** Fetches what changed since last time and keeps it on the device, so it's there offline. */
export async function sync(db: CgDb): Promise<void> {
  const breaks = await call<SharedBreak[]>('GET', 'breaks')
  await db.transaction('rw', db.breaks, async () => { await db.breaks.clear(); await db.breaks.bulkPut(breaks) })
  for (let more = true; more; ) {
    const since = Number((await db.settings.get('sharedSince'))?.value ?? 0)
    const page = await call<{ posts: SharedPost[]; next: number; more: boolean }>('GET', `posts?since=${since}`)
    await db.transaction('rw', db.shared, db.settings, async () => {
      await db.shared.bulkDelete(page.posts.filter((p) => 'deleted' in p).map((p) => p.id))
      const live = page.posts.filter((p): p is SharedEval => !('deleted' in p))
      const old = await db.shared.bulkGet(live.map((p) => p.id))
      await db.shared.bulkPut(live.map((p, i) => withChange(p, old[i])))
      await db.settings.put({ key: 'sharedSince', value: page.next })
    })
    more = page.more
  }
  for (let more = true; more; ) {
    const since = Number((await db.settings.get('schemesSince'))?.value ?? 0)
    const page = await call<{ term: string; schemes: (SharedScheme | { course: string; deleted: true })[]; next: number; more: boolean }>('GET', `schemes?since=${since}`)
    await db.transaction('rw', db.schemes, db.settings, async () => {
      await db.schemes.filter((s) => s.term !== page.term).delete() // last semester's
      await db.schemes.bulkDelete(page.schemes.filter((s) => 'deleted' in s).map((s) => s.course))
      await db.schemes.bulkPut(page.schemes.filter((s): s is SharedScheme => !('deleted' in s)))
      await db.settings.put({ key: 'schemesSince', value: page.next })
    })
    more = page.more
  }
  for (let more = true; more; ) {
    const since = Number((await db.settings.get('resourcesSince'))?.value ?? 0)
    const page = await call<{ resources: ResourceChange[]; next: number; more: boolean }>('GET', `resources?since=${since}`)
    await db.transaction('rw', db.resources, db.settings, async () => {
      await db.resources.bulkDelete(page.resources.filter((r) => 'deleted' in r).map((r) => r.id))
      await db.resources.bulkPut(page.resources.filter((r): r is Resource => !('deleted' in r)))
      await db.settings.put({ key: 'resourcesSince', value: page.next })
    })
    more = page.more
  }
}

/** Shared posts go. Grades and your own evals stay. */
export async function signOut(db: CgDb): Promise<void> {
  await call('POST', 'auth/signout')
  await forget(db)
}
export async function forget(db: CgDb): Promise<void> {
  // The server has already dropped this device. This turns the browser's side off too.
  const reg = await globalThis.navigator?.serviceWorker?.getRegistration()
  await (await reg?.pushManager?.getSubscription())?.unsubscribe()
  await db.transaction('rw', [db.shared, db.schemes, db.resources, db.breaks, db.settings], async () => { await db.shared.clear(); await db.breaks.clear(); await db.schemes.clear(); await db.resources.clear(); await db.settings.bulkDelete(['sharedSince', 'schemesSince', 'resourcesSince', 'people', 'peopleAt']) })
}
