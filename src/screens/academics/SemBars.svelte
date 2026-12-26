<script lang="ts">
  import { expectedSgpa, sgpa, show } from '../../core/cgpa'
  import { SEMESTERS, semName, semRank } from '../../core/semesters'
  import { academics } from '../../data/academics.svelte'
  import { store } from '../../data/store.svelte'
  import Count from '../../ui/Count.svelte'
  /** One bar for each semester with courses. Tap one to look at it. A dashed one is only what the student expects. */
  const bars = $derived(SEMESTERS.filter((s) => s === academics.seen || s === store.sem || store.courses.some((c) => c.sem === s)).map((sem) => {
    const real = sgpa(store.courses, sem)
    const t = real.units ? real : semRank(sem) >= semRank(store.sem) ? expectedSgpa(store.courses, sem) : real
    return { sem, value: t.units ? show(t) : '', guess: !real.units }
  }))
  // The gap between semesters is what matters, so the lowest bar is always short and the highest is always tall.
  const values = $derived(bars.filter((b) => b.value).map((b) => Number(b.value)))
  const low = $derived(Math.min(...values))
  const spread = $derived(Math.max(0.8, Math.max(...values) - low))
  const height = (v: string) => (v ? 26 + (50 * (Number(v) - low)) / spread : 8)
  let strip: HTMLElement
  $effect(() => {
    academics.seen
    const b = strip.querySelector<HTMLElement>('[aria-pressed=true]')
    if (b) strip.scrollLeft = b.offsetLeft - strip.clientWidth + b.offsetWidth + 24
  })
</script>

<div class="strip" role="group" aria-label="Semesters" bind:this={strip}>
  {#each bars as b (b.sem)}
    <button aria-pressed={b.sem === academics.seen} aria-label="{semName(b.sem)}{b.value ? `, SGPA ${b.value}${b.guess ? ' expected' : ''}` : ''}" onclick={() => (academics.seen = b.sem)}>
      <span>{#if b.value}<Count value={b.value} />{/if}</span><i class={{ guess: b.guess }} style:height="{height(b.value)}px"></i><span>{b.sem}</span>
    </button>
  {/each}
</div>

<style>
  .strip { position: relative; display: flex; align-items: flex-end; gap: 5px; overflow-x: auto; scrollbar-width: none; padding-top: var(--s2); }
  .strip > :first-child { margin-inline-start: auto; }
  button { --press: 0.94; flex: none; width: 40px; padding: 0; display: grid; justify-items: center; gap: 5px; font-size: var(--t-small); line-height: 1.2; color: var(--ink-soft); transform-origin: bottom; }
  i { width: 100%; background: var(--panel-strong); transition: height var(--move), background-color var(--quick); }
  .guess { background: none; border: 2px dashed var(--edge); }
  [aria-pressed='true'] { color: var(--ink); font-weight: 700; }
  [aria-pressed='true'] i { background: var(--ink); }
  [aria-pressed='true'] .guess { background: none; border-color: var(--ink); }
</style>
