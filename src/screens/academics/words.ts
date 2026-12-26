import { one } from '../../core/marks'
/** How far from the class average, such as "10.5 above average". */
export const gap = (by: number, unit = '') => (Math.abs(by) < 0.05 ? 'Level with the average' : `${one(Math.abs(by))} ${unit && `${one(Math.abs(by)) === '1' ? 'mark' : 'marks'} `}${by > 0 ? 'above' : 'below'} average`)
/** What someone typed as a number. '' is null, and anything else that isn't a number is NaN, which never passes the checks. */
export const read = (s: string) => (s.trim() === '' ? null : Number(s.trim().replace(',', '.').replace('−', '-')))
