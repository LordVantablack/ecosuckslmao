<script lang="ts">
  import { mine } from '../../data/degree.svelte'
  import { store } from '../../data/store.svelte'
  import Page from '../../ui/Page.svelte'
  import Private from './Private.svelte'
  let { onclose, onpick }: { onclose: () => void; onpick: () => void } = $props()
  function pick(minor: string | undefined) { store.setPlan({ minor }); if (minor) onpick(); else onclose() }
</script>

<Page title="Pick a minor" nav --row="56px" --arrow="48px" {onclose}>
  <div class="fill">
    <p>You declare a minor at the end of second year. Not every one runs at Goa, so ask before you count on it.</p>
    {#each mine.minors as m (m.id)}{@const n = Math.min(mine.of(m).taken, m.courses)}
      <button class="flat" onclick={() => pick(m.id)}><b>{m.name}</b>{#if n}<b class="n">{n} of {m.courses} taken</b>{:else}<span class="n soft">{m.courses} courses</span>{/if}</button>
    {/each}
    {#if mine.minor}<button class="flat" onclick={() => pick(undefined)}><b>No minor</b></button>{/if}
    <Private />
  </div>
</Page>

<style>
  .fill { min-height: calc(100dvh - env(safe-area-inset-top) - 56px - var(--nav)); margin-bottom: calc(-1 * var(--s5)); display: flex; flex-direction: column; }
  p { flex: none; margin-bottom: 14px; line-height: 1.4; }
  .fill > button { flex: none; min-height: 52px; padding: 4px 0; display: flex; align-items: center; justify-content: space-between; gap: var(--s3); border-top: 1px solid var(--line); text-align: start; line-height: 1.2; }
  .n { flex: none; font-size: var(--t-small); }
</style>
