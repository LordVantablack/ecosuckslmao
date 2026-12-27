<script lang="ts">
  import { WHY_MAX, termName, type Review } from '../core/reviews'
  import { niceName } from '../core/setup'
  import { store } from '../data/store.svelte'
  import type { CourseReviews } from '../data/reviews.svelte'
  import { flip } from 'svelte/animate'
  import { grow, shuffle } from '../ui/motion'
  import Icon from '../ui/Icon.svelte'
  import Page from '../ui/Page.svelte'
  import MyReviewCard from './MyReviewCard.svelte'
  import Pick from './Pick.svelte'
  import ReviewSummary from './ReviewSummary.svelte'
  import Sheet from '../ui/Sheet.svelte'
  /** Every review of one course. */
  let { r, title, onwrite, onclose }: { r: CourseReviews; title: string; onwrite: () => void; onclose: () => void } = $props()

  let prof = $state('')
  let sort = $state<'new' | 'high' | 'low'>('new')
  const profs = $derived([...new Set(r.list?.map((x) => x.prof).filter(Boolean))].sort())
  const shown = $derived((r.list ?? []).filter((x) => !prof || x.prof === prof).sort((a, b) => (sort === 'new' ? 0 : sort === 'high' ? b.stars - a.stars : a.stars - b.stars)))

  let reporting = $state.raw<Review | null>(null)
  let reason = $state('')
  let error = $state('')
  let busy = $state(false)
  async function report(ev: SubmitEvent) {
    ev.preventDefault()
    busy = true; error = ''
    try { await r.report(reporting!.id, reason); reporting = null; store.say('Reported. Someone will check it.') } catch (e) { error = (e as Error).message }
    busy = false
  }
  /** After sending or editing theirs from further down, show them where it went. */
  let card = $state<HTMLElement>()
  let seen = r.mine?.version
  $effect(() => {
    const v = r.mine?.version
    if (v !== seen && v) card?.scrollIntoView({ block: 'center' })
    seen = v
  })
</script>

<Page title="Reviews" above={title} icon="arrow" small {onclose}>
<div class="in">
  <div class="mine" bind:this={card}>{#if r.mine}<MyReviewCard {r} {onwrite} />{/if}</div>
  <ReviewSummary list={shown} />
  <div class="row picks">
    {#if profs.length}<Pick id="rv-prof" label="Taught by" options={[['', 'Any professor'], ...profs.map((p) => [p, p] as const)]} value={prof} onpick={(p) => (prof = p)} />{/if}
    {#if (r.list?.length ?? 0) > 1}<Pick id="rv-sort" label="Order" plain="new" options={[['new', 'Newest year'], ['high', 'Highest first'], ['low', 'Lowest first']] as const} value={sort} onpick={(s) => (sort = s)} />{/if}
  </div>
  <div>
    {#each shown as x (x.id)}
      <article animate:flip={shuffle()}>
        <div class="by"><b class="stars" aria-label="{x.stars} out of 5">{x.stars}</b><div><p><b>{x.by ? `${niceName(x.by.name)}, ${x.by.id}` : 'Anonymous'}</b></p><p class="soft meta">{[x.prof, x.term && termName(x.term).split(',')[0]].filter(Boolean).join(', ') || 'Didn’t say which professor or semester'}</p></div></div>
        {#if x.text}<p class="text">{x.text}</p>{/if}
        <button class="report soft" onclick={() => { reporting = x; reason = error = '' }}>Report</button>
      </article>
    {:else}<p class="soft">No reviews yet.</p>{/each}
  </div>
</div>
  {#if r.taken && !r.mine}<div class="bar"><button class="btn main" onclick={onwrite}>Write a review</button></div>{/if}
</Page>

{#if reporting}
  <Sheet close title="What’s wrong with it?" onclose={() => (reporting = null)}>
    <form class="stack" onsubmit={report}>
      <label>Whoever approves reviews for this course sees this, but not who sent it.<input id="rv-report" bind:value={reason} maxlength={WHY_MAX} required autocomplete="off" /></label>
      {#if error}<p role="alert" class="error" transition:grow><Icon name="alert" /><span>{error}</span></p>{/if}
      <button class="btn main" disabled={busy}>{busy ? 'Sending…' : 'Send report'}</button>
    </form>
  </Sheet>
{/if}

<style>
  .mine:empty { display: none; }
  article { padding: var(--s4) 0 6px; border-top: 1px solid var(--line); background: var(--bg); }
  .in { display: flex; flex-direction: column; margin-top: -2px; --scales: 16px; } .picks { margin: var(--s4) 0; } .meta { font-size: 0.9375rem; }
  .by { display: flex; align-items: center; gap: var(--s3); line-height: 1.3; } .by p b { font-weight: 600; }
  .stars { flex: none; width: 44px; height: 44px; display: grid; place-items: center; border: 2px solid var(--ink); font-size: 1.375rem; }
  .text { margin-top: var(--s3); text-wrap: pretty; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
  .report { min-height: 44px; padding: 0; font-size: 0.9375rem; text-decoration: underline; text-underline-offset: 3px; }
  .bar { position: sticky; inset-block-end: 0; margin: 0 calc(-1 * var(--s5)) calc(-1 * (var(--s5) + env(safe-area-inset-bottom))); padding: var(--s3) var(--s5) calc(var(--s3) + env(safe-area-inset-bottom)); background: var(--bg); border-top: 1px solid var(--line); display: grid; } .bar .btn { min-height: 52px; font-size: var(--t-body); }
</style>
