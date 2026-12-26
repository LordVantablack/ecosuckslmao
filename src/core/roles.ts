import { codeKey } from './cgpa'

/**
 * Who can do what. The server enforces this, and the app uses the same rules to
 * decide what to show. The owner is set in Cloudflare (ADMIN_EMAILS), not here.
 */
export type Role = 'president' | 'rep' | 'helper' | 'course'
export interface Rule {
  name: string
  what: string
  /** how many per branch, or per course for 'course' */
  max: number
  /** who can add and remove them, besides the owner */
  by: 'president' | null
}
/** Change the limits here. Nothing else needs to change with them. */
export const ROLES: Record<Role, Rule> = {
  president: { name: 'President', what: 'Runs the branch: posts evals, approves uploads and reviews, and picks the rep and helpers', max: 1, by: null },
  rep: { name: 'Second-year rep', what: 'Posts evals and approves uploads for the branch’s second-year courses', max: 1, by: 'president' },
  helper: { name: 'Branch helper', what: 'Posts evals and approves uploads for any course in the branch', max: 2, by: 'president' },
  course: { name: 'Course helper', what: 'Posts evals and approves uploads for one course, such as MATH F211', max: 2, by: null },
}
export interface HeldRole { role: Role; value: string }
export interface Person { admin: boolean; roles?: HeldRole[] }

const CODE = /^([A-Z]{2,5})[A-Z](\d)\d{2}[A-Z]*(-\d)?$/
/** 'CSF213' belongs to branch 'CS'. */
export const branchOf = (course: string) => CODE.exec(codeKey(course))?.[1]
/** 'CSF213' is a second-year course. */
const secondYear = (course: string) => CODE.exec(codeKey(course))?.[2] === '2'
const has = (p: Person, role: Role, value: string | undefined) => !!value && !!p.roles?.some((r) => r.role === role && r.value === value)

/** Post, change and remove evals, marking schemes and averages for a course. */
export function canPost(p: Person, course: string): boolean {
  const branch = branchOf(course)
  return p.admin || has(p, 'president', branch) || has(p, 'helper', branch) || (secondYear(course) && has(p, 'rep', branch)) || has(p, 'course', codeKey(course))
}
/** Approve or turn down uploaded notes, handouts and papers. */
export const canApproveUploads = canPost
/** Approve or turn down course reviews. */
export const canApproveReviews = (p: Person, course: string) => p.admin || has(p, 'president', branchOf(course))
/** Add or remove someone in this role. */
export const canManage = (p: Person, role: Role, value: string) => p.admin || (ROLES[role].by === 'president' && has(p, 'president', value))
/** Branches whose people and log they can see. Null means all of them. */
export const managed = (p: Person): string[] | null => (p.admin ? null : (p.roles ?? []).filter((r) => r.role === 'president').map((r) => r.value))

export interface LogEntry { id: number; at: number; email: string; name: string; action: string; branch: string; course: string; target: string; detail: string }
/** What each entry in the change log reads as. Add new kinds here. */
export const ACTIONS: Record<string, string> = {
  'role.add': 'added', 'role.remove': 'removed',
  'eval.add': 'posted', 'eval.edit': 'changed', 'eval.remove': 'removed',
  'scheme.share': 'shared the marking scheme for', 'scheme.edit': 'changed the marking scheme for', 'scheme.remove': 'removed the marking scheme for',
  'resource.approve': 'approved the upload', 'resource.reject': 'turned down the upload', 'resource.edit': 'changed the details of', 'resource.remove': 'removed the upload',
  'review.approve': 'approved a review of', 'review.reject': 'turned down a review of', 'review.hide': 'hid a review of', 'review.keep': 'kept a reported review of',
}
