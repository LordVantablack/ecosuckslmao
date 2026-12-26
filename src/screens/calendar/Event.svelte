<script lang="ts">
  import { fullName, moved, shortName, type Item } from '../../core/calendar'
  import { timeText } from '../../core/evals'
  import type { SharedEval } from '../../core/shared'
  import { KINDS, endOf, startOf } from '../../core/timetable'
  import { cal } from '../../data/week.svelte'
  /** What's written on a class, eval or reminder. `size` is how much room there is: `line` is a full-width row. */
  let { item, size }: { item: Item; size: 'line' | 'tight' | 'three' | 'week' } = $props()
  const e = $derived(item.type === 'class' ? null : item.e)
  const b = $derived(item.type === 'class' ? item.block : null)
  const code = $derived(b?.code ?? e?.code ?? '')
  const name = $derived(e ? fullName(e, cal.titleOf(e.code)) : cal.titleOf(code))
  const place = $derived(b?.room ?? e?.place ?? '')
  const was = $derived((e as SharedEval | null)?.was?.place)
  const time = $derived(b ? `${startOf(b.from)} to ${endOf(b.to)}` : e ? timeText(e) || (e.kind === 'Reminder' ? 'Any time' : 'Time not out yet') : '')
  const sub = $derived([b && b.kind !== 'L' ? KINDS[b.kind] : '', time, b?.clash ? 'Clashes with another class' : e ? moved(e) : ''].filter(Boolean).join(', '))
</script>

{#snippet room()}{#if was && was !== place}<s>{was}</s> {/if}{place}{/snippet}

{#if size === 'line' || size === 'tight'}
  <span class="main"><b>{name}</b><span class="sub">{sub}{#if size === 'tight' && place}, {@render room()}{/if}</span></span>
  {#if size === 'line'}<b class="room">{@render room()}</b>{/if}
{:else}
  {#if size === 'week' && code}
    <span class="codes"><b>{#each code.split(' ') as part}{part}<br />{/each}</b>{#if e}{shortName(e)}<br />{/if}{@render room()}</span>
  {/if}
  <span class={['names', size === 'week' && code && 'wide']}><b>{name}</b>{@render room()}</span>
{/if}

<style>
  .main, .sub { display: block; } .main { flex: 1; }
  .main b { font-size: var(--t-body); overflow-wrap: anywhere; } .sub { font-size: var(--t-small); }
  .room { flex: none; max-width: 45%; font-size: var(--t-body); text-align: end; }
  s { font-weight: 500; }
  .codes { font-size: var(--t-tiny); line-height: 1.15; overflow-wrap: anywhere; }
  .names { font-size: var(--t-small); line-height: 1.08; overflow-wrap: break-word; hyphens: auto; } .names b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
  .wide { display: none; }
  @media (min-width: 900px) { .codes { display: none; } .wide { display: block; } }
</style>
