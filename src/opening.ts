/**
 * The library that draws itself when the app opens. It's in index.html already (see src/opening.html),
 * so this only decides when it leaves: once it's drawn or tapped, and the app behind it is ready.
 */
const el = document.getElementById('opening')
const app = document.getElementById('app')!
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
/** Milliseconds for the drawing, matching --sp in opening.html. */
const DRAW = 4400

let drawn: () => void
const finished = new Promise<void>((r) => (drawn = r))
function skip() {
  el!.classList.add('drawn')
  drawn()
}
if (el) {
  app.inert = true // nothing behind it can be reached with a keyboard yet
  // It started when the page did, not when this script arrived.
  const left = (el.classList.contains('short') ? DRAW * 0.3 : DRAW) - performance.now()
  setTimeout(() => drawn(), calm ? 0 : left)
  el.addEventListener('click', skip)
  addEventListener('keydown', skip, { once: true })
}

/** Lets the library go, once `ready` is done. If that takes a while, says what it's waiting for. */
export async function leaveOpening(ready: Promise<unknown>, waiting = '') {
  if (!el) return
  const slow = setTimeout(() => (el.querySelector('p')!.textContent = waiting), 2500)
  await Promise.all([finished, ready.catch(() => {})])
  clearTimeout(slow)
  try { localStorage.setItem('opened', '1') } catch { /* it plays in full again next time */ }
  removeEventListener('keydown', skip)
  app.inert = false
  if (calm) return el.remove()
  el.style.pointerEvents = 'none'
  el.querySelector('svg')!.animate({ transform: ['none', 'scale(1.06)'] }, { duration: 260, easing: 'ease-in', fill: 'forwards' })
  await el.animate({ opacity: [1, 0] }, { duration: 260, easing: 'ease-in', fill: 'forwards' }).finished
  el.remove()
}
