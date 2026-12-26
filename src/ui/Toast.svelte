<script lang="ts">
  import { store } from '../data/store.svelte'
  /**
   * The short message at the bottom. A dialog covers and disables everything outside it, so each one
   * has its own copy and only the top one can be seen or tapped. `low` is for where there's no bottom bar.
   */
  let { low = false }: { low?: boolean } = $props()
</script>

<div class={['toast', low && 'low']} role="status">
  {#if store.toast}<div><span>{store.toast.text}</span>{#if store.toast.undo}<button onclick={() => { store.toast?.undo?.(); store.hush() }}>Undo</button>{/if}</div>{/if}
</div>

<style>
  .toast { position: fixed; inset: auto var(--s4) calc(144px + env(safe-area-inset-bottom)); display: grid; place-items: center; pointer-events: none; z-index: 2; }
  .low { inset-block-end: calc(var(--s4) + env(safe-area-inset-bottom)); }
  .toast div { pointer-events: auto; display: flex; align-items: center; gap: var(--s3); min-height: var(--tap); padding: 0 var(--s4); border-radius: var(--r1); background: var(--ink); color: var(--bg); }
  .toast button { min-height: var(--tap); font-weight: 700; text-decoration: underline; }
  @media (min-width: 900px) { .toast { inset-block-end: var(--s5); } }
</style>
