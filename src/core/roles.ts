import { codeKey } from './cgpa'

/**
 * Who can do what. The server enforces this, and the app uses the same rules to
 * decide what to show. The owner is set in Cloudflare (ADMIN_EMAILS), not here.
 */
export type Role = 'president' | 'rep2' | 'rep1' | 'course'
export interface Rule {
  name: string
  what: string
  /** how many per branch, or per course for 'course' */
  max: number
  /** who can add and remove them, besides the owner */
  by: 'president' | null
  /** the years whose courses they look after: CS F213 is second year. Empty for one course only. */
  years: number[]
}
/** Change limits, years and who appoints whom here. Nothing else needs to change with them. */
export const ROLES: Record<Role, Rule> = {
  president: { name: 'President', what: 'Looks after the branch’s third-year courses and up, approves reviews, picks the two reps, and covers for a rep who hasn’t been picked yet', max: 1, by: null, years: [3, 4, 5] },
  rep2: { name: 'Second-year rep', what: 'Posts evals and handles reported uploads for the branch’s second-year courses', max: 1, by: 'president', years: [2] },
  rep1: { name: 'First-year rep', what: 'Posts evals and handles reported uploads for first-year courses, including the ones every branch takes', max: 1, by: 'president', years: [1] },
  course: { name: 'Course helper', what: 'Posts evals and handles reported uploads for one course, such as MATH F211', max: 2, by: null, years: [] },
}
/** First-years of every branch take the same courses, so any first-year rep can look after them, and any president can approve their reviews. */
const SHARED_YEARS = [1]
/** A rep whose courses are every branch's, not only their own. */
export const isShared = (role: Role) => ROLES[role].years.some((y) => SHARED_YEARS.includes(y))
/** `cover`: nobody holds this rep role, so the branch's president does its work until someone is picked. */
export interface HeldRole { role: Role; value: string; cover?: true }
/** The roles a president covers while they're empty. */
export const COVERED = (Object.keys(ROLES) as Role[]).filter((r) => ROLES[r].by === 'president')
export interface Person { admin: boolean; roles?: HeldRole[] }

const CODE = /^([A-Z]{2,5})[A-Z](\d)\d{2}[A-Z]*(-\d)?$/
/** 'CSF213' belongs to branch 'CS'. */
export const branchOf = (course: string) => CODE.exec(codeKey(course))?.[1]
const yearOf = (course: string) => Number(CODE.exec(codeKey(course))?.[2])
const has = (p: Person, role: Role, value: string | undefined) => !!value && !!p.roles?.some((r) => r.role === role && r.value === value)

/** Post, change and remove evals, marking schemes and averages for a course. */
export function canPost(p: Person, course: string): boolean {
  const [key, branch, year] = [codeKey(course), branchOf(course), yearOf(course)]
  return p.admin || !!p.roles?.some((r) => (r.role === 'course' ? r.value === key : (r.value === branch || SHARED_YEARS.includes(year)) && !!ROLES[r.role]?.years.includes(year)))
}
/** Who someone is when they post for a course: "CS second-year rep". Null when no role of theirs covers it. */
export function postsAs(roles: HeldRole[], course: string): string | null {
  const r = roles.find((x) => canPost({ admin: false, roles: [x] }, course))
  if (!r) return null
  const name = ROLES[r.role].name.toLowerCase()
  return r.role === 'course' ? name : `${r.value} ${name}`
}
/** Edit notes, handouts and papers, deal with reports, take them down and put them back. */
export const canManageUploads = canPost
/**
 * Approve or turn down course reviews. A branch's president does its courses. First-year courses, and any without
 * a president of their own such as HUELs, go to every president. `presided` is the branches that have one.
 */
export function canApproveReviews(p: Person, course: string, presided: string[]): boolean {
  if (p.admin || has(p, 'president', branchOf(course))) return true
  return !!managed(p)?.length && (SHARED_YEARS.includes(yearOf(course)) || !presided.includes(branchOf(course) ?? ''))
}
/** Add or remove someone in this role. */
export const canManage = (p: Person, role: Role, value: string) => p.admin || (ROLES[role].by === 'president' && has(p, 'president', value))
/** What someone can take on without being asked: one course, or a year of a branch. Presidents are always picked by the owner. */
export const canVolunteer = (role: Role) => role !== 'president'
/** How many things someone can have taken on themselves at once. What they were picked for doesn't count. */
export const MOST_TAKEN = 3
/** Whether nobody looks after this yet: no president, rep or helper, among everyone who has a role. */
export function isOpen(held: HeldRole[], role: Role, value: string): boolean {
  if (!canVolunteer(role)) return false
  // A shared year is open only while nobody in any branch has it, or a volunteer could change what someone picked looks after.
  if (role !== 'course') return !held.some((r) => (r.value === value || isShared(role)) && (r.role === role || r.role === 'president'))
  // A president also covers the years of any rep who's missing.
  const all = held.flatMap((r): HeldRole[] => (r.role === 'president' ? [r, ...COVERED.map((role) => ({ role, value: r.value }))] : [r]))
  return !!branchOf(value) && !canPost({ admin: false, roles: all }, value)
}
/** Branches whose people and log they can see. Null means all of them. */
export const managed = (p: Person): string[] | null => (p.admin ? null : (p.roles ?? []).filter((r) => r.role === 'president').map((r) => r.value))

export interface LogEntry { id: number; at: number; email: string; name: string; action: string; branch: string; course: string; target: string; detail: string; /** the name behind a role's address, once they've signed in */ who?: string | null }
/** What each entry in the change log reads as. Add new kinds here. */
export const ACTIONS: Record<string, string> = {
  'role.add': 'added', 'role.remove': 'removed', 'role.volunteer': 'volunteered for', 'role.leave': 'stopped looking after',
  'eval.add': 'posted', 'eval.edit': 'changed', 'eval.remove': 'removed',
  'break.add': 'added days with no classes:', 'break.edit': 'changed days with no classes:', 'break.remove': 'removed days with no classes:',
  'scheme.share': 'shared the marking scheme for', 'scheme.edit': 'changed the marking scheme for', 'scheme.remove': 'removed the marking scheme for',
  // approve, reject and publish are only in older entries: uploads used to need approval
  'resource.approve': 'approved', 'resource.reject': 'turned down', 'resource.edit': 'changed the details of', 'resource.remove': 'took down',
  'resource.publish': 'added', 'resource.keep': 'kept', 'resource.restore': 'put back',
  'seating.remove': 'removed a seating plan for', 'seating.keep': 'kept a reported seating plan for',
  'review.approve': 'approved a review of', 'review.reject': 'turned down a review of', 'review.hide': 'hid a review of', 'review.keep': 'kept a reported review of',
}
