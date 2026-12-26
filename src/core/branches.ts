import { firstYear, usual } from '../data/usual'

/** Branch code in a BITS ID, its name, and the start of its own course codes. */
export const BRANCHES: [id: string, name: string, own: string[]][] = [
  ['A1', 'Chemical', ['CHE']], ['A3', 'Electrical and Electronics', ['EEE']], ['A4', 'Mechanical', ['ME']],
  ['A7', 'Computer Science', ['CS']], ['A8', 'Electronics and Instrumentation', ['INSTR']], ['AA', 'Electronics and Communication', ['ECE']],
  ['AC', 'Electronics and Computer', ['ECOM']], ['AD', 'Mathematics and Computing', ['MAC']], ['AJ', 'Environmental and Sustainability', ['ENVS', 'ENV']],
  ['B1', 'Biology', ['BIO']], ['B2', 'Chemistry', ['CHEM']], ['B3', 'Economics', ['ECON']], ['B4', 'Mathematics', ['MATH']],
  ['B5', 'Physics', ['PHY']], ['B7', 'Semiconductor and Nanoscience', ['SNS']],
]
const YEARS = ['1', '2', '3']
const key = (code: string) => code.replace(/\s+/g, '').toUpperCase()

/** Course keys a branch usually takes in a year ('1' to '3'), from the placeholder charts. */
function chart(id: string, year: string): Set<string> {
  if (year === '1') return new Set(firstYear().map(key))
  return new Set(['1', '2'].flatMap((s) => usual([id], `${year}-${s}`)).flat().map(key))
}
/**
 * Whether a course belongs under a branch. With a year, only what that branch usually takes then.
 * Without one, its usual courses in every year plus everything with its own code, which covers electives.
 */
export function inBranch(course: string, id: string, year = ''): boolean {
  if (year) return chart(id, year).has(course)
  return BRANCHES.find((b) => b[0] === id)![2].some((o) => new RegExp(`^${o}[A-Z]\\d`).test(course)) || YEARS.some((y) => chart(id, y).has(course))
}
/** Which branches a course shows up under. */
export const branchesOf = (course: string) => BRANCHES.filter((b) => inBranch(course, b[0]))
