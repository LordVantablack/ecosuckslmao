import type { Course } from './types'
/** Whether they're still taking it. A dropped course keeps its W in CGPA and shows nowhere else. */
export const taking = (c: Pick<Course, 'grade'>) => c.grade !== 'W' && c.grade !== 'RC'
