<script lang="ts">
  import { tick } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { codeKey } from '../core/cgpa'
  import { isId, niceName, readId, readMail, pastCourses, setupSem, ticked, usualOptions, type Option } from '../core/setup'
  import { loadCatalog, type Entry } from '../data/catalog'
  import { nav } from '../data/nav.svelte'
  import { open } from '../data/open.svelte'
  import { store } from '../data/store.svelte'
  import { cover, lift, page } from '../ui/motion'
  import SetupCourses from './SetupCourses.svelte'
  import SetupYou, { type You } from './SetupYou.svelte'
  let { arrived = false, over, onclose }: { arrived?: boolean; /** the dialog it's in, when it's opened again from inside the app */ over?: HTMLElement; onclose?: () => void } = $props()
  /** Two screens for someone new: who they are, then their courses. Nothing is saved until the end, so going back is free. */
  const today = new Date()
  const p = store.profile
  const mail = readMail(store.me!.email)
  let you = $state<You>({ name: store.name, nick: p.nick, be: p.be, msc: p.msc, id: p.bitsId, typing: !mail?.first, joined: mail?.joined || p.joined })
  let step = $state<'you' | 'courses'>('you')
  let options = $state.raw<Option[]>([])
  let added = $state.raw<Option[]>([])
  let all = $state.raw<Entry[]>([])
  let madeFor = ''
  const catalog = loadCatalog().then((l) => (all = l), () => {})
  const sem = $derived(setupSem(you.joined, today))
  /** Someone whose courses are here already only needs to say who they are. */
  const have = $derived(store.courses.some((c) => c.sem === sem))

  async function next() {
    if (have) return finish()
    await catalog
    // Going back and forth keeps their ticks, unless they changed branch or year.
    const key = `${you.be} ${you.msc} ${sem}`
    if (key !== madeFor) {
      const taken = new Set(store.courses.map((c) => codeKey(c.code)))
      options = usualOptions(you.be, you.msc, sem, all, (c) => taken.has(codeKey(c)))
      madeFor = key
    }
    go('courses')
  }
  const scroller = $derived(over ?? window)
  async function go(to: typeof step) {
    step = to
    await tick()
    scroller.scrollTo(0, 0)
    document.querySelector<HTMLElement>(`[data-step=${to}] h1`)?.focus({ preventScroll: true })
  }
  const past = $derived.by(() => { const taken = new Set(store.courses.map((c) => codeKey(c.code))); return pastCourses(you.be, you.msc, readId(you.id).joined || you.joined, sem, all, (c) => taken.has(codeKey(c))) })
  let y = 0
  /** How it goes: up off Home, or staying still while choosing sections slides over it, or back where it came from. */
  let going: 'up' | 'still' | 'back' = 'back'
  const leave = (el: HTMLElement) => going === 'up' ? lift(el, () => y) : going === 'back' ? page(el, 0, { direction: 'out' })
    : { duration: cover(el).duration!, css: () => `position: fixed; inset: -${y}px 0 0; z-index: 5; clip-path: inset(${y}px 0 0)` }
  /** A second tap while it leaves must not add everything twice. */
  let finished = false
  /** `later` keeps what they've filled in so far, and adds no courses. `choose` when picking sections comes next. */
  async function finish({ choose = false, later = false } = {}) {
    if (finished) return
    finished = true
    y = over ? over.scrollTop : scrollY
    try {
      const joined = readId(you.id).joined || you.joined
      if (!later) {
        await catalog
        await store.startSem(sem, have ? [] : ticked(options, added))
        await store.fillPast(past)
      } else if (joined && !have) store.setSem(sem)
      going = choose ? 'still' : later && over ? 'back' : 'up'
      if (!over) open.sections = choose
      await store.setProfile({ name: you.name.trim() === niceName(store.me!.name) ? '' : you.name.trim(), nick: you.nick.trim(), be: you.be, msc: you.msc, bitsId: later && !isId(you.id) ? '' : you.id, joined, done: true })
    } catch (e) {
      finished = false
      open.sections = false
      throw e
    }
    // The button said Home, and it may have been opened from More. This closes everything open, so sections come after it.
    if (over && !later) nav.go('home')
    if (over) { onclose!(); open.sections = choose; return }
    await tick()
    scrollTo(0, 0)
  }
  const later = () => finish({ later: true })

  /** Courses slide in over the first screen, which moves a little the same way. Going back undoes it. */
  const push = (el: Element, { from }: { from: number }) => ({ ...cover(el), css: (t: number, u: number) => (prefersReducedMotion.current ? `opacity: ${t}` : `translate: ${from * u}% 0`) })
  const enter = (el: HTMLElement) => (over ? page(el) : { duration: 0 })
  /** True while it comes in over the sign-in page. */
  // svelte-ignore state_referenced_locally
  let arriving = $state(arrived && !prefersReducedMotion.current)
</script>

<div class={['steps', { arriving }]} in:enter|global out:leave|global>
  {#if step === 'you'}
    <div class="step" data-step="you" transition:push={{ from: -25 }}><SetupYou bind:you {mail} {arriving} last={have} onarrived={() => (arriving = false)} onnext={next} onlater={later} /></div>
  {:else}
    <div class="step" data-step="courses" transition:push={{ from: 100 }}><SetupCourses bind:options bind:added {all} {you} {sem} filled={past.length > 0} onback={() => go('you')} onnext={(choose) => finish({ choose })} onlater={later} /></div>
  {/if}
</div>

<style>
  .steps { display: grid; overflow-x: clip; }
  .step { grid-area: 1 / 1; background: var(--bg); }
  .arriving { position: relative; z-index: 1; height: 100dvh; overflow: clip; }
  .arriving .step { background: none; }
  [data-step='courses'] { z-index: 1; }
</style>
