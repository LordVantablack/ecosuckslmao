/**
 * How people get to Home. One solid block grows out of something they were looking at (a lit window in the
 * library, or setup's last button), covers what was there, and settles as Home's top block. The rest of Home
 * comes in under it. Nothing is ever see-through: what was there goes only once the block hides it.
 */
import { prefersReducedMotion } from 'svelte/motion'
import type { TransitionConfig } from 'svelte/transition'
import { curve } from './ui/motion'

interface Box { x: number; y: number; w: number; h: number }
const box = (r: DOMRect): Box => ({ x: r.left, y: r.top, w: r.width, h: r.height })
const mix = (a: Box, b: Box, t: number): Box => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t })
const smooth = curve(0.5, 0, 0.1, 1)

/** Milliseconds for growing, then settling. They overlap a little, so it never stops on the way. */
const GROW = 320, SETTLE = 460, OVERLAP = 60

/** Home's top block, once the timetable has loaded. It rarely needs the wait. Null when something else is open. */
export async function topBlock() {
  const find = () => document.querySelector<HTMLElement>('main .day .block')
  for (let i = 0; i < 30 && document.querySelector('main .wrap') && !find(); i++) await new Promise(requestAnimationFrame)
  return find()
}

/**
 * `from` is where the block starts and `over` what it has to hide before `covered` is called.
 * Resolves once Home is in place.
 */
export async function arrive(lead: HTMLElement, from: DOMRect, over: 'screen' | DOMRect, covered: () => void, start?: string) {
  const to = box(lead.getBoundingClientRect())
  let mid: Box
  if (over === 'screen') mid = { x: 0, y: 0, w: innerWidth, h: innerHeight }
  else {
    // As big as the block will end up, so it only has to move after this. Bigger if that wouldn't hide it.
    const w = Math.max(to.w, over.width + 8), h = Math.max(to.h, over.height + 8)
    mid = { x: over.left + over.width / 2 - w / 2, y: over.top + over.height / 2 - h / 2, w, h }
  }
  const colour = getComputedStyle(lead).backgroundColor
  const block = document.createElement('div')
  block.setAttribute('aria-hidden', 'true')
  block.popover = 'manual' // over any open page
  block.style.cssText = `position:fixed;inset:0 auto auto 0;width:100px;height:100px;margin:0;padding:0;border:0;transform-origin:0 0;pointer-events:none;background:${colour}`
  document.body.append(block)
  block.showPopover()

  const all = GROW + SETTLE - OVERLAP, steps = Math.round(all / 16)
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * all
    const b = mix(mix(box(from), mid, smooth(t / GROW)), to, smooth((t - GROW + OVERLAP) / SETTLE))
    return { transform: `translate(${b.x}px, ${b.y}px) scale(${b.w / 100}, ${b.h / 100})` }
  })
  // The rest of Home waits, then comes up under the block as it goes.
  const rest = [...document.querySelectorAll<HTMLElement>('main header, main .day > *, main .coming')].filter((x) => !x.contains(lead))
  const wait = GROW + 60
  rest.forEach((x, i) => x.animate({ opacity: [0, 1], translate: ['0 28px', '0'] }, { duration: 480, delay: wait + Math.min(i, 6) * 40, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'backwards' }))
  document.querySelector('nav')?.animate({ opacity: [0, 1] }, { duration: 320, delay: wait, fill: 'backwards' })
  // The real one stays out of sight until the moving one is exactly on it. Then its words come in.
  lead.animate({ opacity: [0, 0] }, { duration: all })
  const words = [...lead.children].map((x) => x.animate({ opacity: [0, 1] }, { duration: 200, delay: all, fill: 'backwards' }))

  if (start) block.animate({ backgroundColor: [start, colour] }, { duration: 160 })
  const move = block.animate(frames, { duration: all, fill: 'forwards' })
  setTimeout(covered, GROW - 20)
  await move.finished
  block.remove()
  await Promise.all(words.map((a) => a.finished))
}

/**
 * `out:into`: a page that leads to Home. It waits, still, until the block growing out of `from` has covered it.
 * With `next`, another page is about to cover it instead, so it only waits.
 */
export function into(el: HTMLElement, { from, next = () => false, scrolled = () => 0 }: { from: string; next?: () => boolean; scrolled?: () => number }): TransitionConfig {
  if (prefersReducedMotion.current) return { duration: 120, css: (t) => `opacity: ${t}` }
  const start = el.querySelector<HTMLElement>(from)
  const at = start?.getBoundingClientRect()
  if (!next()) void topBlock().then(async (lead) => {
    const gone = () => { el.style.visibility = 'hidden' }
    if (lead && at) return arrive(lead, at, 'screen', gone, getComputedStyle(start!).backgroundColor)
    await el.animate({ opacity: [1, 0] }, { duration: 200 }).finished
    gone()
  })
  return { duration: 1000, css: () => `position: fixed; inset: -${scrolled()}px 0 0; z-index: 5` }
}
/** The same from an open page: `close` runs once it's covered. */
export async function leavePage(button: HTMLElement, close: () => void) {
  const lead = prefersReducedMotion.current ? null : await topBlock()
  if (!lead) return close()
  await arrive(lead, button.getBoundingClientRect(), 'screen', () => { button.closest('dialog')!.style.visibility = 'hidden'; close() }, getComputedStyle(button).backgroundColor)
}
