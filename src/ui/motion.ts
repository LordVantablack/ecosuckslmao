import { prefersReducedMotion } from 'svelte/motion'
import { slide, type TransitionConfig } from 'svelte/transition'
import { nav } from '../data/nav.svelte'
/**
 * How things arrive and leave. Every duration and curve comes from tokens.css, so nothing here or in a screen
 * should hold its own. For anyone who asks their phone for less motion, all of it becomes a short fade.
 *
 * Use as `in:page|global out:page|global`. The `|global` lets it play when the screen that opened it takes it away.
 */
type Way = { direction?: 'in' | 'out' | 'both' }

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
/** The build may write 240ms as .24s. */
const ms = (name: string) => { const v = token(name); return parseFloat(v) * (v.endsWith('ms') ? 1 : 1000) }
const wide = () => matchMedia('(min-width: 900px)').matches

/** A CSS cubic-bezier() as a function, for what Svelte animates. */
export function curve(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  return (x: number) => {
    if (x <= 0 || x >= 1) return Math.min(1, Math.max(0, x))
    let lo = 0, hi = 1, t = x
    for (let i = 0; i < 24; i++) { if (at(x1, x2, t) < x) lo = t; else hi = t; t = (lo + hi) / 2 }
    return at(y1, y2, t)
  }
}
function ease(name: string) {
  const n = token(name).match(/-?[\d.]+/g)!.map(Number) as [number, number, number, number]
  return curve(...n)
}
const timing = (what: 'page' | 'sheet', { direction }: Way) => direction === 'out' ? { duration: ms(`--${what}-out`), easing: ease('--ease-away') } : { duration: ms(`--${what}-in`), easing: ease('--ease') }
const calm = (): TransitionConfig => ({ duration: 120, css: (t) => `opacity: ${t}` })

/** Its place has gone, so it goes at once instead of sliding off over the new one. */
const left = (el: Element, way: Way) => { const p = el.closest<HTMLElement>('[data-place]'); return way.direction === 'out' && !!p && p.dataset.place !== nav.place }

/** A whole screen on top: slides over from the right on a phone, rises gently on a laptop. */
export function page(el: Element, _p?: unknown, way: Way = {}): TransitionConfig {
  if (left(el, way)) return { duration: 0 }
  if (prefersReducedMotion.current) return calm()
  return { ...timing('page', way), css: wide() ? (t, u) => `opacity: ${t}; translate: 0 ${u * 12}px` : (_, u) => `translate: ${u * 100}% 0` }
}

/** What was last tapped, so a page can open out of it. A button isn't focused by a tap on an iPhone, so focus can't say. */
let tapped: { el: Element; at: number } | undefined
if (typeof document !== 'undefined') document.addEventListener('click', (e) => { const el = (e.target as Element).closest?.('button, a'); tapped = el ? { el, at: performance.now() } : undefined }, true)
const recent = () => (tapped && performance.now() - tapped.at < 1000 ? tapped.el : undefined)
/** The coloured thing a button belongs to: its block, or a row marked `data-opens`. Otherwise the button itself. */
const holder = (button: Element) => button.closest('.block, [data-opens]') ?? button
/** What each open page came out of, so it can go back in. */
const origins = new WeakMap<Element, Element>()
/** The fades playing inside a page, so closing one halfway starts clean. */
const fades = new WeakMap<Element, Animation[]>()
const colour = (el: Element) => getComputedStyle(el).backgroundColor
/** The page now opening, if it might be coming out of another page. */
let arriving = 0
const inView = (el: Element, panel: DOMRect) => { const r = el.getBoundingClientRect(); return el.isConnected && r.width > 0 && r.bottom > panel.top && r.top < panel.bottom && r.right > panel.left && r.left < panel.right }

/**
 * A page with a coloured top opens out of what was tapped, if that's the same colour: a course's blue tile, a class's
 * block, an eval's red one. It goes back in when it closes. With nothing of its colour to come from, or `plain`, it moves like
 * any other page.
 */
export function open(el: HTMLElement, plain = false, way: Way = {}): () => TransitionConfig {
  const out = way.direction === 'out'
  if (!out && !plain) arriving = performance.now()
  // Its size is known only once its dialog is showing, which is just after this runs.
  return () => {
    fades.get(el)?.forEach((a) => a.cancel())
    if (left(el, way) || prefersReducedMotion.current) return page(el, 0, way)
    const button = recent()
    // Another page is opening out of this one, so it waits underneath.
    if (out && button?.matches('.block') && el.contains(button) && performance.now() - arriving < 300) return { duration: ms('--page-in'), css: () => '' }
    if (plain) return page(el, 0, way)
    const top = el.querySelector('.top')!
    const box = el.getBoundingClientRect()
    if (!out) {
      const from = button && !el.contains(button) ? holder(button) : undefined
      const match = from && [from, ...from.querySelectorAll('svg, .block')].find((x) => colour(x) === colour(top) && inView(x, box))
      if (match) origins.set(el, match)
      else origins.delete(el)
    }
    const origin = origins.get(el)
    if (!origin || !inView(origin, box)) return page(el, 0, way)
    const r = origin.getBoundingClientRect()
    const [y, right, bottom, x] = [r.top - box.top, Math.max(0, box.right - r.right), Math.max(0, box.height - r.height), Math.max(0, r.left - box.left)]
    const duration = ms(out ? '--page-out' : '--page-in')
    // The words change over while it's moving.
    const play = (what: Element, frames: Keyframe[], time: number, delay = 0) => what.animate(out ? frames.reverse() : frames, { duration: time, delay, easing: token('--ease'), fill: out ? 'both' : 'backwards' })
    const swap = ms('--press-in')
    const fading = [play(el, [{ opacity: 0 }, { opacity: 1 }], swap, out ? duration - swap : 0)]
    for (const part of [...top.children, ...el.querySelectorAll(':scope > :not(.top)')]) fading.push(play(part, [{ opacity: 0 }, { opacity: 1 }], out ? swap : ms('--slide'), out ? 0 : swap))
    fades.set(el, fading)
    return { duration, easing: ease('--ease'), css: (_, u) => `translate: 0 ${y * u}px; clip-path: inset(0 ${right * u}px ${bottom * u}px ${x * u}px)` }
  }
}
/** A sheet comes up from the bottom, and leaves from wherever a finger let go of it. On a laptop it opens in place. */
export function sheet(el: HTMLElement, _p?: unknown, way: Way = {}): TransitionConfig {
  if (left(el, way)) return { duration: 0 }
  if (prefersReducedMotion.current) return calm()
  const dragged = parseFloat(el.style.getPropertyValue('--drag')) || 0
  const flick = dragged > 0 && way.direction === 'out' && { easing: ease('--ease') } // already moving, so no slow start
  return { ...timing('sheet', way), ...flick, css: wide() ? (t, u) => `opacity: ${t}; scale: ${1 - u * 0.04}` : (t, u) => `translate: 0 calc(${dragged * t}px + ${u * 100}%)` }
}
/** A small menu opening from the button that was tapped. */
export function unfold(_: Element, _p?: unknown, way: Way = {}): TransitionConfig {
  if (prefersReducedMotion.current) return calm()
  const out = way.direction === 'out'
  return { duration: ms(out ? '--quick' : '--place-in'), easing: ease(out ? '--ease-away' : '--ease'), css: (t, u) => `opacity: ${t}; scale: ${1 - u * 0.12}` }
}
/** The dark behind a sheet. */
export const scrim = (el: Element, _p?: unknown, way: Way = {}): TransitionConfig => ({ duration: left(el, way) ? 0 : timing('sheet', way).duration, css: (t) => `opacity: ${t}` })
/**
 * One of the five places taking over from another. They're side by side, so nothing slides across.
 * It's solid from the first frame: the old one has already gone, so fading in would blink the page white.
 * The first one doesn't move, because the opening or setup brings it in.
 */
let been = false
export function place(_: Element): TransitionConfig {
  const first = !been
  been = true
  if (first || prefersReducedMotion.current) return { duration: 0 }
  return { duration: ms('--place-in'), easing: ease('--ease'), css: (_, u) => `translate: 0 ${u * 8}px` }
}
/** A panel that comes up from the bottom edge and covers what was there, which waits underneath until it's covered. */
export function cover(_: Element, _p?: unknown, { direction }: Way = {}): TransitionConfig {
  if (prefersReducedMotion.current) return calm()
  return { duration: ms('--page-in'), easing: ease('--ease'), css: direction === 'out' ? () => 'z-index: 0' : (_, u) => `translate: 0 ${u * 100}dvh` }
}
/** A whole screen goes up and away, with the next one already underneath. `from` is how far it had been scrolled. */
export function lift(_: Element, from = () => 0): TransitionConfig {
  if (prefersReducedMotion.current) return calm()
  return { duration: ms('--page-in'), easing: ease('--ease'), css: (_, u) => `position: fixed; inset: -${from()}px 0 0; z-index: 5; clip-path: inset(${from()}px 0 0); translate: 0 ${-u * 100}dvh` }
}
/** A short message coming up from the bottom edge. `transition:rise` */
export function rise(_: Element): TransitionConfig {
  if (prefersReducedMotion.current) return calm()
  return { duration: ms('--slide'), easing: ease('--ease'), css: (t, u) => `opacity: ${t}; translate: 0 ${u * 16}px` }
}
/** Blocks that appear and go in place, like classes when they're switched off. `transition:fade` */
export const fade = (_: Element): TransitionConfig => ({ duration: ms('--quick'), css: (t) => `opacity: ${t}` })
/** The next or previous day, week or month. `way` is 1 for later and -1 for earlier: `in:turn={way} out:turn={-way}` */
export function turn(_: Element, way: number): TransitionConfig {
  if (prefersReducedMotion.current) return calm()
  return { duration: ms('--slide'), easing: ease('--ease'), css: (_, u) => `translate: ${u * way * 100}% 0` }
}
/** Something opening in the page, pushing what's below it down. `transition:grow` */
export const grow = (el: Element): TransitionConfig => prefersReducedMotion.current ? { duration: 0 } : slide(el, { duration: ms('--slide'), easing: ease('--ease') })
/** For `animate:flip={shuffle()}` on a list whose rows move, join or leave. */
export const shuffle = () => ({ duration: prefersReducedMotion.current ? 0 : ms('--slide'), easing: ease('--ease') })
/** A number on its way to a new value. Used by Count. */
export const counting = () => ({ duration: prefersReducedMotion.current ? 0 : ms('--count'), easing: ease('--ease') })
