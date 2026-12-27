import type { Rules } from '../core/degree'
/**
 * What each branch and minor needs, typed in from the BITS academic bulletin of 2025-26, December 2026: the discipline core and
 * electives from pages IV-6 to IV-27 and IV-110 to IV-125, humanities from IV-125 to IV-128, and minors from IV-129 to IV-141.
 *   bits-pilani.ac.in/wp-content/uploads/uploadsnew/Academic-Bulletin-2025-26.pdf
 * It covers people who joined in 2025 or before. An entry with slashes is one course, and any of its codes will do.
 * `equal` has courses that are the same one under two branches' codes, which dual degrees take once.
 */
export const BULLETIN = '2025-26'
let rules: Promise<Rules> | null = null
/** Loaded the first time someone opens Degree. */
export const loadRules = () => (rules ??= import('./degree.json').then((m) => m.default as unknown as Rules))
