<script lang="ts">
  import { flip } from 'svelte/animate'
  import { daysText, type SharedBreak } from '../core/breaks'
  import { nowParts } from '../core/evals'
  import { store } from '../data/store.svelte'
  import Icon from '../ui/Icon.svelte'
  import { grow, shuffle } from '../ui/motion'
  import BreakForm from './BreakForm.svelte'
  import MorePage from './MorePage.svelte'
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

<MorePage title="Days with no classes" {onclose}>
  <p class="note">Everyone’s classes are hidden on these days, on Home and Calendar. Evals and reminders stay.</p>
  {#if next.length}{@render days(next)}{:else}<p>None coming up. Add midsems, compres or a holiday.</p>{/if}
  <button class="btn main with" onclick={() => (editing = 'new')}><Icon name="plus" size={20} weight={2.4} />Add days</button>
  {#if past.length}<div class="names"><h2>Over</h2>{@render days(past)}</div>{/if}

  {#snippet over()}
    {#if editing}<BreakForm b={editing === 'new' ? null : editing} everyone onclose={() => (editing = null)} />{/if}
  {/snippet}
</MorePage>
