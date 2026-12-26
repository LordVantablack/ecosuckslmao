import type { Course, Grade } from '../src/core/types'
let n = 0
export const c = (sem: string, code: string, units: number, grade: Grade | null): Course => ({
  id: `c${n++}`, code, title: code, units, sem, grade, order: n,
})
/** Small seeded generator so a failure can be repeated. */
export function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}
