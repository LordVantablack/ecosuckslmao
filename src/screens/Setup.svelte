<script lang="ts">
  import { tick } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { codeKey } from '../core/cgpa'
  import { niceName, readId, readMail, pastCourses, setupSem, ticked, usualOptions, type Option } from '../core/setup'
  import { loadCatalog, type Entry } from '../data/catalog'
  import { open } from '../data/open.svelte'
  import { store } from '../data/store.svelte'
  import { into } from '../arrive'
  import { cover } from '../ui/motion'
  import SetupCourses from './SetupCourses.svelte'
  import SetupYou, { type You } from './SetupYou.svelte'
  let { arrived = false }: { arrived?: boolean } = $props()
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
  async function go(to: typeof step) {
    step = to
    await tick()
    scrollTo(0, 0)
    document.querySelector<HTMLElement>(`[data-step=${to}] h1`)?.focus({ preventScroll: true })
  }
  const past = $derived.by(() => { const taken = new Set(store.courses.map((c) => codeKey(c.code))); return pastCourses(you.be, you.msc, readId(you.id).joined || you.joined, sem, all, (c) => taken.has(codeKey(c))) })
  let y = 0
  /** Choosing sections comes next, and slides over this. */
  let choosing = false
  /** A second tap while it leaves must not add everything twice. */
  let finished = false
  async function finish() {
    if (finished) return
    finished = true
    y = scrollY
    try {
      await catalog
      await store.startSem(sem, have ? [] : ticked(options, added))
      await store.fillPast(past)
      await store.setProfile({ name: you.name.trim() === niceName(store.me!.name) ? '' : you.name.trim(), nick: you.nick.trim(), be: you.be, msc: you.msc, bitsId: you.id, joined: readId(you.id).joined || you.joined, done: true })
    } catch (e) {
      finished = false
      throw e
    }
    await tick()
    scrollTo(0, 0)
  }

  /** Courses slide in over the first screen, which moves a little the same way. Going back undoes it. */
  const push = (el: Element, { from }: { from: number }) => ({ ...cover(el), css: (t: number, u: number) => (prefersReducedMotion.current ? `opacity: ${t}` : `translate: ${from * u}% 0`) })
  /** True while it comes in over the sign-in page. */
  // svelte-ignore state_referenced_locally
  let arriving = $state(arrived && !prefersReducedMotion.current)
</script>

<div class={['steps', { arriving }]} out:into|global={{ from: 'footer .btn', next: () => choosing, scrolled: () => y }}>
  {#if step === 'you'}
    <div class="step" data-step="you" transition:push={{ from: -25 }}><SetupYou bind:you {mail} {arriving} last={have} onarrived={() => (arriving = false)} onnext={next} /></div>
  {:else}
    <div class="step" data-step="courses" transition:push={{ from: 100 }}><SetupCourses bind:options bind:added {all} {you} {sem} filled={past.length > 0} onback={() => go('you')} onnext={async (choose) => { choosing = choose; await finish(); open.sections = choose }} /></div>
  {/if}
</div>

<style>
  .steps { display: grid; overflow-x: clip; }
  .step { grid-area: 1 / 1; background: var(--bg); }
  .arriving { position: relative; z-index: 1; height: 100dvh; overflow: clip; }
  .arriving .step { background: none; }
  [data-step='courses'] { z-index: 1; }
</style>
