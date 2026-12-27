import { NEW_PROFILE, sameCourse, sameDays, sameEval, toItem, type CourseBody, type Gone, type Item, type Kind, type Profile } from '../core/account'
import type { Days } from '../core/breaks'
import type { Eval } from '../core/evals'
import { semRank } from '../core/semesters'
import { taking } from '../core/taking'
import type { Course } from '../core/types'
import type { CgDb, Synced } from './db'
import { call } from './remote'

/**
 * Keeps courses, your own evals, your own days off, classes you moved and your profile the same on every device you sign in on.
 *
 * `synced` holds what the account last had, so a difference from it means this device
 * changed something. Changes made here win over older ones made elsewhere. Grades and
 * marks aren't part of it: they stay with the course on this device, and a course that
 * has them is never removed from here because another device removed it. A dropped
 * course isn't sent: its W is a grade, so the account only sees that the course is gone.
 */
const keyOf = (i: { kind: Kind; id: string }) => `${i.kind}:${i.id}`
const hasPrivate = (c: Course) => c.grade !== null || !!c.marks || (!!c.expected && !c.guess)

async function here(db: CgDb): Promise<Map<string, Item>> {
  const [courses, evals, me, breaks, ignored, moves] = await Promise.all([db.courses.toArray(), db.evals.toArray(), db.settings.get('profile'), db.ownBreaks.toArray(), db.ignoredBreaks.toArray(), db.moves.toArray()])
  const all = [...courses.filter(taking).map((c) => toItem('course', c.id, c)), ...evals.map((e) => toItem('eval', e.id, e)), ...breaks.map((b) => toItem('break', b.id, b)), ...ignored.map((i) => toItem('ignore', i.id, i)), ...moves.map((m) => toItem('move', m.id, m)), me ? toItem('me', 'me', me.value as Profile) : null]
  return new Map(all.filter((i) => i !== null).map((i) => [keyOf(i), i]))
}
const TABLES = (db: CgDb) => [db.courses, db.evals, db.files, db.settings, db.synced, db.ownBreaks, db.ignoredBreaks, db.moves]

async function changes(db: CgDb): Promise<(Item | Gone)[]> {
  const [mine, was] = await Promise.all([here(db), db.synced.toArray()])
  const had = new Map(was.map((s) => [s.key, s.body]))
  return [
    ...[...mine].filter(([k, i]) => had.get(k) !== JSON.stringify(i.body) && had.get(k) !== '').map(([, i]) => i),
    ...was.filter((s) => s.body && !mine.has(s.key)).map((s): Gone => { const [kind, ...id] = s.key.split(':'); return { kind: kind as Kind, id: id.join(':'), body: null } }),
  ]
}
export const hasChanges = async (db: CgDb) => (await db.transaction('r', TABLES(db), () => changes(db))).length > 0

async function pull(db: CgDb) {
  const got = new Map<string, Item | Gone>()
  let since = Number((await db.settings.get('accountSince'))?.value ?? 0)
  for (let more = true; more; ) {
    const page = await call<{ items: (Item | Gone)[]; next: number; more: boolean }>('GET', `account?since=${since}`)
    for (const i of page.items) got.set(keyOf(i), i)
    since = page.next; more = page.more
  }
  await db.transaction('rw', TABLES(db), async () => {
    const mine = await here(db)
    const had = new Map((await db.synced.toArray()).map((s) => [s.key, s.body]))
    const bare = !(await db.courses.count())
    for (const [key, item] of got) {
      if (!item.body) continue
      const body = JSON.stringify(item.body)
      let local = mine.get(key)
      if (!local && !had.get(key)) {
        // Added separately here, or replaced elsewhere under a new id. Join them, keeping this device's grades and files.
        const twin = [...mine].find(([k, m]) => m.kind === item.kind && (!had.get(k) || got.get(k)?.body === null) && got.get(k)?.body == null
          && (item.kind === 'course' ? sameCourse(item.body as CourseBody, m.body as CourseBody) : item.kind === 'eval' ? sameEval(item.body as Eval, m.body as Eval) : item.kind === 'break' && sameDays(item.body, m.body as Days)))
        if (twin) {
          await rename(db, item, twin[1].id)
          mine.delete(twin[0]); had.delete(twin[0]); await db.synced.delete(twin[0])
          local = twin[1]
        }
      }
      const changedHere = !!had.get(key) && (local ? JSON.stringify(local.body) : '') !== had.get(key)
      if (!changedHere) await write(db, item)
      await db.synced.put({ key, body })
    }
    for (const [key, item] of got) {
      if (item.body || !had.has(key)) continue
      const local = mine.get(key)
      if (local && JSON.stringify(local.body) !== had.get(key) && had.get(key)) { await db.synced.delete(key); continue } // changed here since, so it goes back
      const c = item.kind === 'course' ? await db.courses.get(item.id) : null
      if (c && hasPrivate(c)) { await db.synced.put({ key, body: '' } satisfies Synced); continue } // removed elsewhere, but its grade is only here
      await db.synced.delete(key)
      if (item.kind === 'course') await db.courses.delete(item.id)
      if (item.kind === 'break') await db.ownBreaks.delete(item.id)
      if (item.kind === 'ignore') await db.ignoredBreaks.delete(item.id)
      if (item.kind === 'move') await db.moves.delete(item.id)
      if (item.kind === 'eval') { await db.evals.delete(item.id); await db.files.where('evalId').equals(item.id).delete() }
    }
    // On a new device, open the latest semester rather than 1-1.
    if (bare) {
      const last = (await db.courses.toArray()).map((c) => c.sem).sort((a, b) => semRank(b) - semRank(a))[0]
      if (last) await db.settings.put({ key: 'sem', value: last })
    }
    await db.settings.put({ key: 'accountSince', value: since })
  })
}

async function rename(db: CgDb, to: Item, from: string) {
  if (to.kind === 'course') {
    const c = await db.courses.get(from)
    await db.courses.delete(from)
    if (c) await db.courses.put({ ...c, id: to.id })
  } else if (to.kind === 'break') await db.ownBreaks.delete(from)
  else {
    await db.evals.delete(from)
    await db.files.where('evalId').equals(from).modify({ evalId: to.id })
  }
}
async function write(db: CgDb, i: Item) {
  if (i.kind === 'me') await db.settings.put({ key: 'profile', value: i.body })
  else if (i.kind === 'break') await db.ownBreaks.put({ ...i.body, id: i.id })
  else if (i.kind === 'ignore') await db.ignoredBreaks.put({ id: i.id })
  else if (i.kind === 'move') await db.moves.put({ ...i.body, id: i.id })
  else if (i.kind === 'eval') await db.evals.put({ ...i.body, id: i.id })
  else if (i.kind === 'course') {
    const { picks: _, ...old } = (await db.courses.get(i.id)) ?? { grade: null }
    await db.courses.put({ ...old, ...i.body, id: i.id })
  }
}

const MAX = 15000
async function push(db: CgDb) {
  const all = await db.transaction('r', TABLES(db), () => changes(db))
  const bytes = (x: unknown) => new TextEncoder().encode(JSON.stringify(x)).length
  while (all.length) {
    const items: (Item | Gone)[] = []
    for (let size = 0; all.length && items.length < 100 && (!items.length || size + bytes(all[0]) < MAX); ) { size += bytes(all[0]); items.push(all.shift()!) }
    await call('PUT', 'account', { items })
    await db.transaction('rw', db.synced, async () => {
      await db.synced.bulkDelete(items.filter((i) => !i.body).map(keyOf))
      await db.synced.bulkPut(items.filter((i) => i.body).map((i) => ({ key: keyOf(i), body: JSON.stringify(i.body) })))
    })
  }
}

/** One at a time, even with two tabs open. */
export function syncAccount(db: CgDb): Promise<void> {
  const run = async () => { await pull(db); await push(db) }
  return globalThis.navigator?.locks ? navigator.locks.request('cg-account', run) : run()
}
/** After signing out, the next sign-in compares everything afresh. */
export const forgetAccount = (db: CgDb) => db.transaction('rw', db.synced, db.settings, async () => { await db.synced.clear(); await db.settings.bulkDelete(['accountSince', 'pushSent']) })
export const readProfile = async (db: CgDb): Promise<Profile> => ({ ...NEW_PROFILE, ...((await db.settings.get('profile'))?.value as Profile | undefined) })
