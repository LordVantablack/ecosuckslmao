/**
 * The cat and the dog outside the library, as ink silhouettes. A pose is a small skeleton, and any two poses
 * can be blended, so the cat really walks, sits down and curls up instead of swapping between drawings.
 * Units are about a pixel. The ground is y = 0, up is negative, and they face right.
 */
type P = [x: number, y: number]
/** A point on the body with how thick it is there. */
type Blob = [x: number, y: number, r: number]
export interface Pose {
  hip: Blob; mid: Blob; chest: Blob; neck: Blob; head: Blob
  /** radians, positive looks down */ tilt: number
  /** paws: far front, near front, far back, near back */ paws: [P, P, P, P]
  /** how far the heel sits off the ground, 1 standing and 0 flat */ heel: number
  /** three points after the hip */ tail: [P, P, P]
  /** 1 open, 0 shut */ eye: number
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Blends two poses, or anything made of numbers. */
export function blend<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number') return mix(a, b as number, t) as T
  if (Array.isArray(a)) return a.map((x, i) => blend(x, (b as unknown[])[i], t)) as T
  return Object.fromEntries(Object.entries(a as object).map(([k, v]) => [k, blend(v, (b as Record<string, unknown>)[k], t)])) as T
}

export const CAT = {
  stand: { hip: [-19, -27, 9], mid: [0, -26.5, 8.6], chest: [17, -27, 9], neck: [26, -33.5, 7.2], head: [34.5, -40, 9.4], tilt: 0.06, paws: [[21, 0], [17, 0], [-17, 0], [-22, 0]], heel: 1, tail: [[-34, -30], [-42, -42], [-39, -55]], eye: 1 },
  sit: { hip: [-9, -10.5, 11], mid: [-2, -20, 10], chest: [6, -28, 8.6], neck: [9.5, -37, 7.4], head: [14, -46.5, 9.6], tilt: 0.02, paws: [[14, 0], [10, 0], [2, 0], [-1, 0]], heel: 0.1, tail: [[-24, -3.5], [-34, -4], [-40, -11]], eye: 1 },
  sleep: { hip: [-13, -10.5, 11], mid: [0, -11.5, 11.6], chest: [11, -9.5, 10], neck: [18, -9.5, 8.4], head: [25.5, -9.4, 9.4], tilt: 0.34, paws: [[27, -0.5], [21, -0.5], [-6, 0], [-9, 0]], heel: 0, tail: [[-25, -6], [-22, -2.6], [-6, -2.6]], eye: 0 },
  /** Front end down, back end up, as every cat does on getting up. */
  stretch: { hip: [-17, -27, 9.4], mid: [-1, -20, 8.6], chest: [14, -11, 8.4], neck: [23, -15, 7], head: [31.5, -21, 9.4], tilt: -0.12, paws: [[36, 0], [31, 0], [-15, 0], [-20, 0]], heel: 1, tail: [[-30, -36], [-34, -50], [-26, -58]], eye: 0 },
} satisfies Record<string, Pose>
export const DOG = {
  sleep: { hip: [-24, -12.5, 13], mid: [-3, -12.5, 12.4], chest: [15, -12.5, 12.6], neck: [27, -11, 9], head: [37, -9.6, 9.4], tilt: 0.12, paws: [[49, -1], [42, -1], [-12, 0], [-16, 0]], heel: 0, tail: [[-40, -5], [-50, -3.4], [-58, -5]], eye: 0 },
  look: { hip: [-24, -12.5, 13], mid: [-3, -12.8, 12.4], chest: [14, -14.5, 12.6], neck: [23, -24, 9], head: [31, -34, 9.6], tilt: 0.02, paws: [[49, -1], [42, -1], [-12, 0], [-16, 0]], heel: 0, tail: [[-40, -5], [-50, -6], [-57, -13]], eye: 1 },
} satisfies Record<string, Pose>

/** Ground covered by one full stride of the cat. */
export const STRIDE = 44
/** The walk: each paw stays put on the ground for most of the stride, then swings forward. `phase` counts strides, `much` eases it in and out. */
export function walk(phase: number, much: number): Pose {
  const p = structuredClone(CAT.stand) as Pose
  const HOLD = 0.62, REACH = (STRIDE * HOLD) / 2
  // Cats move a back paw, then the front one on the same side.
  ;[0.75, 0.25, 0.5, 0].forEach((lag, i) => {
    const t = (((phase + lag) % 1) + 1) % 1, paw = p.paws[i as 0]
    if (t < HOLD) paw[0] += (REACH - (t / HOLD) * REACH * 2) * much
    else {
      const s = (t - HOLD) / (1 - HOLD), e = s * s * (3 - 2 * s)
      paw[0] += (-REACH + e * REACH * 2) * much
      paw[1] -= Math.sin(Math.PI * s) * (i < 2 ? 5.5 : 4) * much
    }
  })
  const w = Math.PI * 4 * phase, bob = much * 0.8
  p.hip[1] += Math.sin(w) * bob
  p.chest[1] += Math.sin(w + 2.2) * bob
  p.mid[1] += Math.sin(w + 1) * bob * 0.6
  p.neck[1] += Math.sin(w + 2) * bob * 0.7
  p.head[1] += Math.sin(w + 1.6) * bob * 0.6
  p.head[0] += Math.sin(w) * much * 0.5
  const s = Math.PI * 2 * phase
  p.tail[1][0] += Math.sin(s - 0.6) * 2.4 * much
  p.tail[2][0] += Math.sin(s - 1.5) * 5 * much
  return p
}

const n = (v: number) => v.toFixed(1)
const dot = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 1 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-2 * r)} 0Z`
/** A smooth limb through some points, as thick at each as it says. */
function limb(pts: Blob[], smooth = 6): string {
  const at: Blob[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[i - 1] ?? pts[i]!, pts[i]!, pts[i + 1]!, pts[i + 2] ?? pts[i + 1]!]
    for (let k = 0; k < smooth; k++) {
      const t = k / smooth
      at.push([0, 1, 2].map((j) => 0.5 * (2 * b[j]! + (c[j]! - a[j]!) * t + (2 * a[j]! - 5 * b[j]! + 4 * c[j]! - d[j]!) * t * t + (3 * b[j]! - a[j]! - 3 * c[j]! + d[j]!) * t ** 3)) as Blob)
    }
  }
  at.push(pts.at(-1)!)
  const left: string[] = [], right: string[] = []
  at.forEach(([x, y, r], i) => {
    const a = at[i - 1] ?? at[i]!, b = at[i + 1] ?? at[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l
    left.push(`${n(x + nx * r)} ${n(y + ny * r)}`); right.unshift(`${n(x - nx * r)} ${n(y - ny * r)}`)
  })
  return `M${left.join('L')}L${right.join('L')}Z${dot(...at[0]!)}${dot(...at.at(-1)!)}`
}
/** Where the joint goes when two bones reach from a to b. `side` picks which way it bends. */
function joint(a: P, b: P, one: number, two: number, side: number): P {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy) || 1, (one + two) * 0.999)
  const along = (one * one - two * two + d * d) / (2 * d), off = Math.sqrt(Math.max(0, one * one - along * along)), l = Math.hypot(dx, dy) || 1
  return [a[0] + (dx / l) * along - (dy / l) * off * side, a[1] + (dy / l) * along + (dx / l) * off * side]
}
/** Nothing goes through the ground. */
const off = ([x, y]: P, r: number): P => [x, Math.min(y, -r)]

export interface Drawn { body: string; /** drawn over the body in the paper colour */ marks: string; /** open eyes, filled */ eye: string }
/** The outline for a pose. `breath` runs from 0 to 1. */
export function draw(p: Pose, dog = false, breath = 0): Drawn {
  const b = (x: Blob, k: number): Blob => [x[0], x[1] - k * breath * 0.6, x[2] + k * breath * 0.7]
  const [hip, mid, chest, neck] = [b(p.hip, 0.7), b(p.mid, 1), b(p.chest, 0.8), b(p.neck, 0.3)], head = p.head
  let d = limb([hip, mid, chest, neck, head])
  const k = dog ? 1.25 : 1
  for (const i of [0, 1] as const) {
    const [x, y] = p.paws[i], top: P = [chest[0] - 1, Math.min(chest[1] + 4, -5 * k)], ankle: P = [x - 1, y - 4 * k]
    const e = off(joint(top, ankle, 11 * k, 11 * k, 1), 3.3 * k)
    d += limb([[...top, 5 * k], [...e, 3.3 * k], [...ankle, 2.3 * k]]) + limb([[x - 1.2, y - 2.4 * k, 2.3 * k], [x + 2.4 * k, y - 1.9 * k, 1.9 * k]], 2)
  }
  for (const i of [2, 3] as const) {
    const [x, y] = p.paws[i], top: P = [hip[0], Math.min(hip[1] + 2, -7 * k)]
    const heel: P = [x - mix(8, 5, p.heel) * k, y - mix(2.4, 9, p.heel) * k]
    const knee = off(joint(top, heel, 12.5 * k, 12 * k, -1), 4.6 * k)
    d += limb([[...top, 7 * k], [...knee, 4.6 * k], [...heel, 2.4 * k]]) + limb([[...heel, 2.4 * k], [x - 1, y - 2.3 * k, 2.2 * k], [x + 2.4 * k, y - 1.9 * k, 1.9 * k]], 3)
  }
  d += limb([[hip[0] - 5, hip[1] - 2, 4 * k], [...p.tail[0], 2.8 * k], [...p.tail[1], 2.4 * k], [...p.tail[2], dog ? 1.4 : 2]])
  const c = Math.cos(p.tilt), s = Math.sin(p.tilt), r = head[2]
  const to = (x: number, y: number): P => [head[0] + (x * c - y * s) * r, head[1] + (x * s + y * c) * r]
  const shape = (...q: P[]) => `M${q.map(([x, y]) => to(x, y).map(n).join(' ')).join('L')}Z`
  let marks = ''
  if (dog) {
    d += limb([[...to(0.3, 0.18), r * 0.72], [...to(1.25, 0.34), r * 0.46], [...to(1.72, 0.32), r * 0.36]]) + dot(...to(1.9, 0.12), r * 0.2)
    // the ear hangs over the head, so it needs an outline of its own to be seen
    const at = (x: number, y: number) => to(x, y).map(n).join(' ')
    marks += `M${at(-0.05, -0.62)}C${at(-0.75, -0.75)} ${at(-1.05, 0.5)} ${at(-0.72, 0.98)}C${at(-0.3, 1.2)} ${at(0.12, 0.3)} ${at(-0.05, -0.62)}Z`
  } else {
    d += limb([[...to(0.25, 0.22), r * 0.72], [...to(0.8, 0.32), r * 0.42]], 3) + shape([-0.96, -0.2], [-0.74, -1.52], [0.02, -0.9]) + shape([-0.08, -0.8], [0.52, -1.48], [0.86, -0.4])
  }
  const at = to(dog ? 0.55 : 0.42, dog ? -0.18 : -0.12), w = r * (dog ? 0.18 : 0.19)
  if (p.eye < 0.5) marks += `M${to(dog ? 0.32 : 0.16, -0.06).map(n).join(' ')}Q${to(dog ? 0.54 : 0.42, 0.2).map(n).join(' ')} ${to(dog ? 0.78 : 0.68, -0.02).map(n).join(' ')}`
  return { body: d, marks, eye: p.eye < 0.5 ? '' : dot(at[0], at[1], w) }
}
