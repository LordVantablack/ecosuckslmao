<script lang="ts">
  import { cgpa, sgpa, show } from '../core/cgpa'
  import { SEMESTERS, semName } from '../core/semesters'
  import { store } from '../data/store.svelte'

  const used = $derived(new Set(store.courses.map((c) => c.sem)))
  // Fifth year and most summers stay hidden until they're used. PS I makes the second summer common.
  const shown = $derived(SEMESTERS.filter((s) => used.has(s) || s === store.sem || s === 'S2' || (s[0] !== 'S' && (s[0]! < '5' || used.has('4-2')))))
  const total = $derived(cgpa(store.courses))
  const level = $derived(total.units ? (total.points / total.units) * 10 : null)
  let strip = $state<HTMLElement>()
  $effect(() => { store.sem; store.ready; strip?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) })
</script>

<div class="strip" style:--h={level ? '104px' : '12px'} bind:this={strip} role="group" aria-label="Semesters. Bars show SGPA{level ? `, the dashed line is your CGPA, ${show(total)}` : ''}">
  <div class="in">
    {#each shown as s (s)}
      {@const t = sgpa(store.courses, s)}
      <button aria-pressed={s === store.sem} onclick={() => store.setSem(s)} aria-label="{semName(s)}{t.units ? `, SGPA ${show(t)}` : ''}">
        <span class="plot"><i class={{ none: !t.units }} style:height={t.units ? `${(t.points / t.units) * 10}%` : '4px'}></i></span>
        <b>{s[0] === 'S' ? 'Sum' : s}</b>
        <span class="num v">{t.units ? show(t) : ' '}</span>
      </button>
    {/each}
    {#if level}<span class="line" style:--at={level / 100}></span>{/if}
  </div>
</div>

<style>
  .strip { overflow-x: auto; scrollbar-width: none; margin-inline: calc(-1 * var(--s4)); padding: 4px var(--s4); }
  .in { position: relative; display: flex; gap: var(--s1); width: max-content; min-width: 100%; }
  button { flex: 1 0 50px; padding: 0 0 var(--s1); border-radius: var(--r1); display: grid; justify-items: center; color: var(--ink-soft); }
  .plot { height: var(--h); width: 100%; display: flex; align-items: end; justify-content: center; padding-inline: 5px; }
  i { width: 100%; background: var(--panel-strong); border-radius: 8px 8px 3px 3px; transition: height var(--move), background var(--quick); }
  b { margin-top: var(--s2); font-weight: 600; }
  .v { font-size: var(--t-small); min-height: 1.45em; }
  [aria-pressed='true'] { color: var(--ink); }
  [aria-pressed='true'] i { background: var(--accent); }
  .line { position: absolute; inset-inline: 0; top: calc(var(--h) * (1 - var(--at))); border-top: 2px dashed var(--ink); opacity: 0.55; pointer-events: none; transition: top var(--move); }
</style>
