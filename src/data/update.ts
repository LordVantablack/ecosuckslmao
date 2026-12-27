/**
 * Shows a new version of the app without anyone having to close it twice. The browser fetches it quietly and the page
 * already open stays the old one, so this reloads it, but only when nothing they're doing can be lost: before they've touched
 * the app, or while it's out of sight, and never with something open, a box being typed in, or setup under way.
 */
export const canReload = (s: { touched: boolean; hidden: boolean; busy: boolean }) => !s.busy && (s.hidden || !s.touched)

const EVERY = 60000
export function keepFresh() {
  const sw = navigator.serviceWorker
  if (!sw) return
  let touched = false, waiting = false, asked = Date.now()
  /** The very first visit gets its first copy this way too, and that one isn't an update. */
  let had = !!sw.controller
  const busy = () => !!document.querySelector('dialog[open], [data-step]') || !!document.activeElement?.matches('input, textarea, select')
  const go = () => { if (waiting && canReload({ touched, hidden: document.hidden, busy: busy() })) { waiting = false; location.reload() } }
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => (touched = true), { capture: true, passive: true })
  sw.addEventListener('controllerchange', () => { if (had) { waiting = true; go() } had = true })
  // An app on the Home Screen can stay open for days, so coming back to it counts as opening it.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return go()
    touched = false
    go()
    if (Date.now() - asked < EVERY) return
    asked = Date.now()
    sw.getRegistration().then((r) => r?.update()).catch(() => {})
  })
}
