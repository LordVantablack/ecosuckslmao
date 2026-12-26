<script lang="ts">
  import { flip } from 'svelte/animate'
  import { daysText, type SharedBreak } from '../core/breaks'
  import { nowParts } from '../core/evals'
  import { store } from '../data/store.svelte'
  import Icon from '../ui/Icon.svelte'
  import Page from '../ui/Page.svelte'
  import { grow, shuffle } from '../ui/motion'
  import BreakForm from './BreakForm.svelte'
  import MoreRow from './MoreRow.svelte'
  /** The owner's list of midsems, compres and holidays that take everyone's classes off the calendar. */
  let { onclose }: { onclose: () => void } = $props()
  let editing = $state.raw<SharedBreak | 'new' | null>(null)
  const today = nowParts().date
  const all = $derived([...store.breaks].sort((a, b) => a.first.localeCompare(b.first)))
  const next = $derived(all.filter((b) => b.last >= today))
  const past = $derived(all.filter((b) => b.last < today).reverse())
</script>

{#snippet days(l: SharedBreak[])}<ul>{#each l as b (b.id)}<li animate:flip={shuffle()} transition:grow><MoreRow title={b.name || 'No classes'} sub={daysText(b)} onclick={() => (editing = b)} /></li>{/each}</ul>{/snippet}

<Page title="Days with no classes" {onclose}>
  <p class="soft">Everyone’s classes are hidden on these days, on Home and Calendar. Evals and reminders stay.</p>
  {#if next.length}{@render days(next)}{:else}<p>None coming up. Add midsems, compres or a holiday.</p>{/if}
  <button class="btn main add" onclick={() => (editing = 'new')}><Icon name="plus" size={20} weight={2.4} />Add days</button>
  {#if past.length}<div><h2>Over</h2>{@render days(past)}</div>{/if}
  {#if editing}<BreakForm b={editing === 'new' ? null : editing} everyone onclose={() => (editing = null)} />{/if}
</Page>

<style>
  ul { margin: 0; padding: 0; list-style: none; }
  .add { display: flex; align-items: center; justify-content: center; gap: var(--s2); }
</style>
