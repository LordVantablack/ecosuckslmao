<script lang="ts">
  import { ENOUGH, RATES, summary, type ReviewBody } from '../core/reviews'
  /** The average, once there are enough reviews for it to mean something, and where each rating falls between its two ends. */
  let { list }: { list: ReviewBody[] } = $props()
  const sum = $derived(summary(list))
  const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1)
</script>

{#if sum && sum.count >= ENOUGH}
  <div class="score"><b>{sum.stars}</b><span>out of 5, from {sum.count} reviews<br />{sum.again}% would take it again</span></div>
  <div class="scales">
    {#each RATES as [k, name, low, high]}
      {@const v = sum.means[k]}
      {#if v}<div class="scale"><b>{name}</b><div>
        <div class="track" role="img" aria-label="{name}: {v} out of 5, where 5 is {high}"><i style:--at={(+v - 1) / 4}></i></div>
        <div class="ends"><span>{cap(low)}</span><span>{cap(high)}</span></div></div></div>{/if}
    {/each}
  </div>
{:else if sum}<p>{sum.count} {sum.count === 1 ? 'review' : 'reviews'} so far. The average shows from {ENOUGH}, so that one person can’t swing it.</p>{/if}

<style>
  .scales { margin-top: var(--scales, 14px); }
  .score { display: flex; align-items: flex-end; gap: 14px; font-size: 1rem; line-height: 1.35; } .score b { font-size: 4.5rem; line-height: 0.86; letter-spacing: -0.03em; }
  .scale { display: grid; grid-template-columns: 84px 1fr; align-items: center; min-height: 46px; } .scale > b { font-size: 1rem; font-weight: 600; }
  .track { position: relative; height: 14px; }
  .track::before { content: ''; position: absolute; inset: 6px 0; background: var(--line); }
  i { position: absolute; inset-inline-start: calc((100% - 14px) * var(--at)); width: 14px; height: 14px; background: var(--ink); transition: inset-inline-start var(--move); }
  .ends { display: flex; justify-content: space-between; font-size: 0.875rem; line-height: 1.3; color: var(--ink-soft); }
</style>
