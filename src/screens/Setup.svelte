<script lang="ts">
  import { tick } from 'svelte'
  import { cubicOut } from 'svelte/easing'
  import { prefersReducedMotion } from 'svelte/motion'
  import { codeKey } from '../core/cgpa'
  import { niceName, readId, readMail, setupSem, usualOptions, type Option } from '../core/setup'
  import { loadCatalog, type Entry } from '../data/catalog'
  import { store } from '../data/store.svelte'
  import SetupCourses from './SetupCourses.svelte'
  import SetupYou, { type You } from './SetupYou.svelte'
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
  let y = 0
  async function finish() {
    y = scrollY
    if (!have) {
      const last = Math.max(0, ...store.courses.map((c) => c.order))
      await store.putMany([...options, ...added].filter((o) => o.on).map((o, i) => ({ id: crypto.randomUUID(), code: o.code, title: o.title, units: o.units ?? 0, sem, grade: null, order: last + i + 1 })))
    }
    store.setSem(sem)
    await store.setProfile({ name: you.name.trim() === niceName(store.me!.name) ? '' : you.name.trim(), nick: you.nick.trim(), be: you.be, msc: you.msc, bitsId: you.id, joined: readId(you.id).joined || you.joined, done: true })
    await tick()
    scrollTo(0, 0)
  }

  /** Courses slide in over the first screen, which moves a little the same way. Going back undoes it. */
  const push = (_: Element, { from }: { from: string }) => ({
    duration: prefersReducedMotion.current ? 0 : 360, easing: cubicOut,
    css: (_t: number, u: number) => `transform: translateX(calc(${from} * ${u}))`,
  })
  /** The whole of setup lifts away, with Home already underneath. */
  function lift(_: Element) {
    return { duration: prefersReducedMotion.current ? 0 : 420, easing: cubicOut, css: (_t: number, u: number) => `position: fixed; inset: -${y}px 0 0; z-index: 5; transform: translateY(${-u * 100}%)` }
  }
</script>

<div class="steps" out:lift|global>
  {#if step === 'you'}
    <div class="step" data-step="you" transition:push={{ from: '-25%' }}><SetupYou bind:you {mail} onnext={next} /></div>
  {:else}
    <div class="step" data-step="courses" transition:push={{ from: '100%' }}><SetupCourses bind:options bind:added {all} {you} {sem} onback={() => go('you')} onnext={finish} /></div>
  {/if}
</div>

<style>
  .steps { display: grid; overflow-x: clip; }
  .step { grid-area: 1 / 1; background: var(--bg); }
  [data-step='courses'] { z-index: 1; }
</style>
