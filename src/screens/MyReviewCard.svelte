<script lang="ts">
  import { branchOf } from '../core/roles'
  import type { CourseReviews } from '../data/reviews.svelte'
  import { store } from '../data/store.svelte'
  import { grow } from '../ui/motion'
  import Icon from '../ui/Icon.svelte'
  /** Where your own review has got to. */
  let { r, onwrite }: { r: CourseReviews; onwrite: () => void } = $props()
  const HEAD = { waiting: 'Your review is being checked', shown: 'Your review is up', 'turned-down': 'Your review was turned down' }
  /** First-year courses can be approved by any president, the rest by their branch's. */
  const first = $derived(/^[A-Z]+[A-Z]1/.test(r.course) || !branchOf(r.course) ? 'A president' : `The ${branchOf(r.course)} president`)
  let sure = $state(false)
  let busy = $state(false)
  let error = $state('')
  async function drop() {
    busy = true; error = ''
    try { await r.drop(); store.say('Review deleted') } catch (e) { error = (e as Error).message }
    busy = false
  }
</script>

{#if r.mine}
  <section transition:grow>
    <div class="in">
      <h2>{HEAD[r.mine.state]}</h2>
      <p>{r.mine.state === 'waiting' ? `${first} reads it first. It shows here once it’s approved.` : r.mine.why || (r.mine.state === 'shown' ? 'Everyone can read it now.' : 'Change it and send it again.')}</p>
      {#if sure}<div class="row acts" in:grow><button class="btn main" disabled={busy} onclick={drop}>Delete it</button><button class="btn" onclick={() => (sure = false)}>Keep it</button></div>
      {:else}<div class="row links"><button onclick={onwrite}>Edit</button><button onclick={() => (sure = true)}>Delete</button></div>{/if}
      {#if error}<p role="alert" class="error"><Icon name="alert" /><span>{error}</span></p>{/if}
    </div>
  </section>
{/if}

<style>
  .in { display: grid; margin-bottom: 24px; padding: 14px var(--s4) var(--s2); border: 2px solid var(--ink); }
  h2 { font-size: var(--t-body); line-height: normal; } p { margin: var(--s1) 0 6px; font-size: 1rem; line-height: 1.4; }
  .links { gap: var(--s5); } .links button { min-height: 44px; padding: 0; font-size: 1rem; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
  .acts { padding-block: var(--s2); }
</style>
