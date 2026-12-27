<script lang="ts">
  import type { Snippet } from 'svelte'
  import { clock } from '../core/timetable'
  import Mark from '../ui/Mark.svelte'
  /** The one highlighted thing on Home: the next class in blue, or the next eval in red. Its time and room are the biggest words. */
  let { kind, code, status, name, time, place, over = null, change = '', was = '', actions }: {
    kind: 'class' | 'eval'; code: string; status: string; name: string
    /** 16:00, or '' */ time: string; place: string
    /** how much of a class is over, 0 to 1, while it's on */ over?: number | null
    /** "Room changed", if it has since they last looked */ change?: string
    /** what it was before */ was?: string
    actions: Snippet
  } = $props()
  const parts = $derived(time ? clock(+time.slice(0, 2), +time.slice(3)).split(' ') : null)
</script>

<section class={['block', kind, 'lead', { moved: change }]} aria-label={kind === 'class' ? 'Next class' : 'Next eval'}>
  <div class="mark"><Mark {code} size={46} bare /></div>
  <p class="status">{status}</p>
  <h2>{name}</h2>
  {#if change}<p class="was"><span class="changed">{change}</span>{#if was}<s>{was}</s>{/if}</p>{/if}
  <p class="when">
    {#if parts}<b class="big">{parts[0]}<span>{parts[1]}</span></b>{:else}<b class="mid">Time not set</b>{/if}
    <b class={place && place.length <= 6 ? 'big' : 'mid'}>{place || 'No room yet'}</b>
  </p>
  {#if over !== null}<div class="bar" role="img" aria-label="{Math.round(over * 100)}% of the class is over"><i style:scale="{over} 1"></i></div>{/if}
  <div class="acts">{@render actions()}</div>
</section>

<style>
  .lead { --tint: color-mix(in srgb, currentColor 14%, transparent); position: relative; min-height: 244px; padding: 18px var(--s5) var(--s4); display: flex; flex-direction: column; line-height: normal; }
  /* White words on red need a darker tile, not a lighter one. */
  .eval { --tint: color-mix(in srgb, var(--scrim) 40%, transparent); }
  .moved { min-height: 270px; }
  .mark { position: absolute; right: 18px; top: 18px; }
  .status { padding-inline-end: 60px; font-weight: 600; }
  h2 { margin-top: 6px; padding-inline-end: 60px; font-size: 1.6875rem; line-height: 1.1; letter-spacing: -0.01em; text-wrap: balance; overflow-wrap: anywhere; }
  .was { margin-top: var(--s3); display: flex; justify-content: space-between; align-items: center; gap: var(--s3); } .was .changed { padding: 4px 8px; line-height: normal; font-size: 0.9375rem; } .was s { font-size: 1.5rem; white-space: nowrap; }
  .when { margin-top: auto; padding-top: 14px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: var(--s1) var(--s3); }
  .big { font-size: clamp(2.4rem, 13.34vw, 3.25rem); line-height: 0.95; letter-spacing: -0.025em; white-space: nowrap; }
  .big span { margin-inline-start: 6px; font-size: 1.375rem; letter-spacing: 0; }
  .mid { font-size: 1.375rem; line-height: 1.1; overflow-wrap: anywhere; }
  .bar { margin-top: var(--s3); height: 8px; background: var(--tint); }
  .bar i { display: block; height: 100%; background: currentColor; transform-origin: left; transition: scale var(--move); }
  .acts { margin-top: var(--s4); display: flex; gap: var(--s2); }
  .acts :global(button) { flex: 1 1 0; min-height: 46px; padding: 0 var(--s2); background: var(--tint); font-size: 1rem; font-weight: 700; }
</style>
