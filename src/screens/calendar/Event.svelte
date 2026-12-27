<script lang="ts">
  import { CLASS_WORDS, brief, evalTime, fullName, moved, shortName, spanText, type Item } from '../../core/calendar'
  import type { SharedEval } from '../../core/shared'
  import { startOf } from '../../core/timetable'
  import { cal } from '../../data/week.svelte'
  /** What's written on a class, eval or reminder. `row` is in the schedule, `line` is across a whole day, and `tight` shares the day with something else. */
  let { item, size }: { item: Item; size: 'row' | 'line' | 'tight' | 'three' | 'week' } = $props()
  const e = $derived(item.type === 'class' ? null : item.e)
  const b = $derived(item.type === 'class' ? item.block : null)
  const code = $derived(e?.kind === 'Reminder' ? '' : (b?.code ?? e?.code ?? ''))
  const title = $derived(code ? cal.titleOf(code) : '')
  const name = $derived(e ? fullName(e, title) : title)
  const place = $derived(b?.room ?? e?.place ?? '')
  const was = $derived((e as SharedEval | null)?.was?.place)
  const long = $derived(item.from !== null && item.to - item.from > 60)
  const start = $derived(b ? startOf(b.from) : e?.start ? evalTime({ ...e, end: '' }) : '')
  const time = $derived(b ? spanText(item.from!, item.to) : evalTime(e!))
  const none = $derived(e?.kind === 'Reminder' ? 'Any time' : place ? 'Time not out yet' : 'Time and room not out yet')
  const sub = $derived([
    ...(size === 'line' ? [b && CLASS_WORDS[b.kind], e?.kind === 'Reminder' ? 'Your reminder' : time || none] : size === 'tight' ? [start, !(was && was !== place) && place] : [long ? time : start || none, b && b.kind !== 'L' && CLASS_WORDS[b.kind].toLowerCase()]),
    b?.clash && 'clashes with another class', e && !(size === 'tight' && was) && moved(e)?.toLowerCase(),
  ].filter(Boolean).join(', '))
</script>

{#snippet room()}{#if was && was !== place}<s>{was}</s>{' '}{/if}{place}{/snippet}

{#if size === 'row' || size === 'line' || size === 'tight'}
  <span class={['main', size]}><b>{name}</b><span class="sub">{sub}</span>{#if size === 'tight' && was && was !== place}<b>{@render room()}</b>{/if}</span>
  {#if size !== 'tight'}<b class={['room', size]}>{@render room()}</b>{/if}
{:else}
  {#if size === 'week'}
    <span class="codes">{#if code}<b>{#each code.split(' ') as part}{part}<br />{/each}</b>{#if e}{shortName(e)}{#if long}<br /><b>{place}</b>{/if}{:else}{place}{/if}{:else}<b class="task">{name}</b>{/if}</span>
  {/if}
  <span class={['names', size === 'week' && 'wide']}><b><span class="phone">{e ? fullName(e, brief(title)) : brief(title)}</span><span class="laptop">{name}</span></b>{@render room()}</span>
{/if}

<style>
  .main, .sub { display: block; } .main { flex: 1; }
  .main b { display: block; font-size: 1.0625rem; overflow-wrap: anywhere; } .sub { font-size: var(--t-note); line-height: 1.24rem; } .main.row { font-size: 1rem; line-height: 1.2; } .row .sub { display: inline; line-height: inherit; } .line .sub, .tight .sub { line-height: 1.35rem; } .tight { margin-inline-end: -8px; } .sub + b { margin-top: -2px; }
  .room { flex: none; max-width: 45%; font-size: 1.0625rem; text-align: end; }
  .line b, .tight b, .room.line { font-size: 1.125rem; }
  s { font-weight: 500; }
  .codes { font-size: 0.75rem; line-height: 1.15; overflow-wrap: anywhere; } .task { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
  .names { font-size: var(--t-note); line-height: 1.12; overflow-wrap: break-word; } .names b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; font-size: 0.9375rem; }
  .wide, .laptop { display: none; }
  @media (min-width: 900px) { .codes, .phone { display: none; } .wide { display: block; } .laptop { display: inline; } }
</style>
