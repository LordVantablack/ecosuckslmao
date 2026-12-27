/**
 * The library that draws itself when the app opens. It's in index.html already (see src/opening.html),
 * so this only decides when it leaves: once it's drawn or tapped, and the app behind it is ready.
 */
import { arrive, topBlock } from './arrive'

const el = document.getElementById('opening')
const app = document.getElementById('app')!
/** The drawing outlives the opening: the sign-in screen carries on with the same one. */
export const library = el?.querySelector('svg') ?? null
/** They've come back from Google, to the sign-in page they left. */
const back = !!el?.classList.contains('back')
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
/** Milliseconds until the last window is lit, matching library.svg: drawing it, or on later visits only the windows. */
const DRAW = 1600, LIGHT = 460
/** Then the finished drawing stays a moment, or nobody would get to read the name. */
const HOLD = 240, GLANCE = 60

let drawn: () => void
const finished = new Promise<void>((r) => (drawn = r))
function skip() {
  el!.classList.add('drawn')
  drawn()
}
if (el) {
  app.inert = true // nothing behind it can be reached with a keyboard yet
  // It started when the page did, not when this script arrived.
  const left = (el.classList.contains('short') ? LIGHT + GLANCE : DRAW + HOLD) - performance.now()
  setTimeout(() => drawn(), calm || back ? 0 : left)
  el.addEventListener('click', skip)
  addEventListener('keydown', skip, { once: true })
}

/** Lets the library go, once `ready` is done. If that takes a while, says what it's waiting for. */
export async function leaveOpening(ready: Promise<unknown>, waiting = '') {
  if (!el) return
  await finished
  const slow = setTimeout(() => (el.querySelector('p')!.textContent = waiting), 1000)
  await ready.catch(() => {})
  clearTimeout(slow)
  try { localStorage.setItem('opened', '1') } catch { /* it plays in full again next time */ }
  removeEventListener('keydown', skip)
  app.inert = false
  el.style.pointerEvents = 'none'
  const slot = document.querySelector<HTMLElement>('[data-library]')
  if (slot) return handOver(slot)
  if (calm) return el.remove()
  const lead = await topBlock()
  if (lead) return arrive(lead, windowLike(lead), library!.getBoundingClientRect(), () => el.remove())
  // Opened from a notification, or Home has nothing to show yet.
  await el.animate({ opacity: [1, 0] }, { duration: 200, fill: 'forwards' }).finished
  el.remove()
}
/** The window it grows out of: the red one for an exam, a blue one for a class. */
function windowLike(lead: HTMLElement) {
  const kind = lead.classList.contains('eval') ? 'eval' : 'class'
  return library!.querySelector(`.lib-pane[fill*="--${kind}"]`)!.getBoundingClientRect()
}
/** The library doesn't leave, it walks to where the sign-in screen wants it. */
function handOver(slot: HTMLElement) {
  const a = library!.getBoundingClientRect()
  slot.append(library!)
  el!.remove()
  const b = library!.getBoundingClientRect()
  if (calm || back) return
  library!.querySelector('.lib-name')!.animate({ opacity: [1, 0] }, { duration: 160 })
  // The slot may be zoomed in, so the starting place is worked out in its own size.
  const zoom = b.width / library!.clientWidth, by = a.width / b.width
  library!.animate({ transformOrigin: ['0 0', '0 0'], transform: [`translate(${(a.left - b.left) / zoom}px, ${(a.top - b.top) / zoom}px) scale(${by})`, 'none'] }, { duration: 640, easing: 'cubic-bezier(0.4, 0, 0.1, 1)' })
  // The rest of the screen comes in around it, and its highlighter starts over, because it ran while hidden.
  document.querySelectorAll<HTMLElement>('[data-after-library] mark').forEach((x) => { x.style.animation = 'none'; void x.offsetWidth; x.style.animation = '' })
  document.querySelectorAll('[data-after-library]').forEach((x) => {
    const covers = x.getAttribute('data-after-library') === 'cover'
    x.animate(covers ? { translate: ['0 100dvh', '0'] } : { opacity: [0, 1], translate: ['0 24px', '0'] }, { duration: 576, delay: covers ? 160 : 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'backwards' })
  })
}
