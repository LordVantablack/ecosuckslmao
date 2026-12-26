import { nav } from '../data/nav.svelte'
/**
 * What Page and Sheet share: opens the dialog, ties it to the phone's back button, and gives focus back to
 * whatever opened it. `close` should take the component away, and its own transition then plays.
 */
export const layer = (close: () => void) => (el: HTMLDialogElement) => {
  let leaving = false
  const from = document.activeElement as HTMLElement | null
  const ask = () => { if (!leaving) close() }
  const release = nav.layer(ask)
  // Escape, and Android's back. A file picker inside sends its own 'cancel' up here when it's dismissed.
  const cancel = (e: Event) => { if (e.target === el) { e.preventDefault(); ask() } }
  const left = () => { leaving = true; release() }
  const stop = new AbortController()
  const on = (type: string, run: (e: Event) => void, capture = false) => el.addEventListener(type, run, { capture, signal: stop.signal })
  on('cancel', cancel)
  on('close', ask)
  on('outrostart', left, true)
  el.showModal()
  return () => {
    left()
    stop.abort()
    if (!document.activeElement || document.activeElement === document.body) from?.focus({ preventScroll: true })
  }
}
