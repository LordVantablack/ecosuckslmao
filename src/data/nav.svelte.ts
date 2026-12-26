/**
 * Which of the five places is showing, and what's open on top of it. The phone's back button and back swipe
 * close the top thing first, then return to Home, and only then leave the app.
 */
export const PLACES = [['home', 'Home'], ['academics', 'Academics'], ['calendar', 'Calendar'], ['materials', 'Materials'], ['more', 'More']] as const
export type Place = (typeof PLACES)[number][0]
const known = (h: string) => PLACES.find((p) => p[0] === h.slice(1))?.[0]

type Browser = Pick<Window, 'history' | 'location' | 'addEventListener' | 'scrollTo'> & { readonly scrollY: number }

export class Nav {
  place = $state<Place>('home')
  #w: Browser | undefined
  /** What's open on top, each with how to close it. */
  #layers: { close: () => void }[] = []
  /** How many steps back this app has put in the browser's history, and whether one is being undone. */
  #at = 0
  #undoing = false
  #soon = false
  #scroll: Partial<Record<Place, number>> = {}

  start(w: Browser) {
    this.#w = w
    this.place = known(w.location.hash) ?? 'home'
    this.#at = w.history.state?.at ?? 0
    w.addEventListener('popstate', () => this.#moved())
    this.#match()
  }
  /** Closes anything open on top first. Going where they already are scrolls to the top. */
  go(p: Place) {
    const open = this.#layers.length > 0
    while (this.#layers.length) this.#layers.pop()!.close()
    if (p === this.place) { if (open) this.#later(); else this.#w?.scrollTo({ top: 0, behavior: 'smooth' }); return }
    if (this.#w) this.#scroll[this.place] = this.#w.scrollY
    this.place = p
    this.#later()
  }
  /** Back to where they'd scrolled to in this place. */
  settle() { this.#w?.scrollTo({ top: this.#scroll[this.place] ?? 0, behavior: 'instant' }) }
  /** Call when something opens on top. Returns what to call when it starts to leave. */
  layer(close: () => void) {
    const l = { close }
    this.#layers.push(l)
    this.#later()
    return () => { if (this.#layers.includes(l)) { this.#layers = this.#layers.filter((x) => x !== l); this.#later() } }
  }
  get #want() { return +(this.place !== 'home') + this.#layers.length }
  /** One sheet closing as another opens should leave the history alone, so wait until both have happened. */
  #later() {
    if (this.#soon) return
    this.#soon = true
    queueMicrotask(() => { this.#soon = false; this.#match() })
  }
  #match() {
    if (!this.#w || this.#undoing) return
    const url = this.#w.location.pathname + (this.place === 'home' ? '' : `#${this.place}`)
    try {
      if (this.#at > this.#want) { this.#undoing = true; return this.#w.history.go(this.#want - this.#at) }
      while (this.#at < this.#want) this.#w.history.pushState({ at: ++this.#at }, '', url)
      this.#w.history.replaceState({ at: this.#at }, '', url)
    } catch { this.#undoing = false; this.#w = undefined } // some embedded views have no history to use
  }
  #moved() {
    this.#at = this.#w?.history.state?.at ?? 0
    if (this.#undoing) this.#undoing = false
    else while (this.#at < this.#want) {
      const top = this.#layers.pop()
      if (top) top.close()
      else { if (this.#w) this.#scroll[this.place] = this.#w.scrollY; this.place = 'home' }
    }
    this.#match()
  }
}
export const nav = new Nav()
