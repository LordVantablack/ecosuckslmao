import { describe, expect, it } from 'vitest'
import { patternOf } from '../src/core/pattern'
import { Nav } from '../src/data/nav.svelte'
import { curve } from '../src/ui/motion'

/** A browser's history, which moves a moment after it's asked to, as real ones do. */
function browser(hash = '') {
  const list: { state: any; url: string }[] = [{ state: null, url: `/${hash}` }]
  let at = 0
  const heard: (() => void)[] = []
  const w = {
    scrollY: 0,
    scrollTo: () => {},
    addEventListener: (_: string, f: () => void) => { heard.push(f) },
    location: { pathname: '/', get hash() { return list[at]!.url.slice(1) } },
    history: {
      get state() { return list[at]!.state },
      pushState: (state: any, _: string, url: string) => { list.splice(++at, Infinity, { state, url }) },
      replaceState: (state: any, _: string, url: string) => { list[at] = { state, url } },
      go: (n: number) => { setTimeout(() => { at += n; heard.forEach((f) => f()) }) },
    },
  }
  return { w: w as any, depth: () => at, url: () => list[at]!.url, back: () => w.history.go(-1) }
}
const settled = () => new Promise((r) => setTimeout(r, 5))
function begin(hash = '') {
  const b = browser(hash), nav = new Nav()
  nav.start(b.w)
  return { ...b, nav }
}
/** A sheet as layer.ts opens one. */
function opens(nav: Nav) {
  const s = { open: true, close: () => { s.open = false; release() } }
  const release = nav.layer(() => s.close())
  return s
}

describe('back', () => {
  it('closes the top thing, then goes Home, then has nothing left to undo', async () => {
    const { nav, back, depth, url } = begin()
    nav.go('calendar'); await settled()
    const page = opens(nav); await settled()
    const sheet = opens(nav); await settled()
    expect(depth()).toBe(3)
    back(); await settled()
    expect([sheet.open, page.open, nav.place]).toEqual([false, true, 'calendar'])
    back(); await settled()
    expect([page.open, nav.place, url()]).toEqual([false, 'calendar', '/#calendar'])
    back(); await settled()
    expect([nav.place, depth(), url()]).toEqual(['home', 0, '/'])
  })
  it('stays right when things are closed with a button', async () => {
    const { nav, back, depth } = begin()
    nav.go('more'); await settled()
    const s = opens(nav); await settled()
    s.close(); await settled()
    expect(depth()).toBe(1)
    nav.go('materials'); await settled()
    expect(depth()).toBe(1)
    back(); await settled()
    expect(nav.place).toBe('home')
  })
  it('swaps one sheet for another without moving', async () => {
    const { nav, depth } = begin()
    const a = opens(nav); await settled()
    a.close(); const b = opens(nav); await settled()
    expect([depth(), b.open]).toEqual([1, true])
  })
  it('closes what is open when a place is tapped, even the one they are in', async () => {
    const { nav, depth } = begin()
    nav.go('more'); await settled()
    const page = opens(nav), sheet = opens(nav); await settled()
    nav.go('more'); await settled()
    expect([page.open, sheet.open, nav.place, depth()]).toEqual([false, false, 'more', 1])
    const again = opens(nav); await settled()
    nav.go('home'); await settled()
    expect([again.open, nav.place, depth()]).toEqual([false, 'home', 0])
  })
  it('keeps up with taps faster than the history', async () => {
    const { nav, depth, url } = begin()
    nav.go('more'); await Promise.resolve()
    nav.go('home'); await Promise.resolve()
    nav.go('academics'); await settled()
    expect([nav.place, depth(), url()]).toEqual(['academics', 1, '/#academics'])
  })
  it('opens the place in the address, and Home for anything unknown', () => {
    expect(begin('#calendar').nav.place).toBe('calendar')
    expect(begin('#nope').nav.place).toBe('home')
  })
})

describe('patternOf', () => {
  it('gives this semester’s courses different patterns', () => {
    const codes = ['CS F211', 'CS F212', 'CS F241', 'ECON F211', 'MATH F111', 'PHY F111', 'HSS F221', 'BIO F110']
    const taken = codes.map((code) => ({ code, sem: '2-1' }))
    expect(new Set(codes.map((c) => patternOf(c, taken))).size).toBe(8)
    expect(patternOf('CS F999', taken)).toBe(0)
  })
})

describe('curve', () => {
  it('matches CSS cubic-bezier()', () => {
    const ease = curve(0.25, 0.1, 0.25, 1)
    expect([ease(0), ease(1)]).toEqual([0, 1])
    expect(ease(0.5)).toBeCloseTo(0.8024, 3)
  })
})
